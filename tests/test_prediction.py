"""
Tests for the IPPT per-station prediction feature.

Run from the repo root:  python -m unittest discover -s tests -v
Or just this file:       python -m unittest tests.test_prediction -v

PredictionEndpointTests need steps 1 and 3 of the change list
(build_prediction in services.py and GET /api/prediction in ui_routes.py).
PredictModelCapsTests only need step 2 (predictive_model.py).
"""

import logging
import os
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

logging.disable(logging.CRITICAL)

from app import create_app
from config import Config
from extensions import limiter
from predictive_model import OUTPUT_LIMITS, predict_future_scores

# Each station's key in the API response, and its maximum IPPT points
MAX_POINTS = {"pushUps": 25, "sitUps": 25, "runSeconds": 50}
STATION_FIELDS = {"current", "predicted", "currentPts", "predictedPts", "maxPts"}

# A typical recruit, used as the starting point for the model tests
NORMAL_INPUTS = {
    "age": 20,
    "current_pushups": 36,
    "current_situps": 42,
    "current_runtime": 730,
    "training_frequency": 4,
    "training_duration": 6,
    "adherence_pct": 80,
}


class PredictionEndpointTests(unittest.TestCase):
    """GET /api/prediction, run against a fresh database with the seeded demo user."""

    def setUp(self):
        self._db_file = tempfile.NamedTemporaryFile(suffix=".db", delete=False)
        self._db_file.close()  # Windows can't delete a file that is still open
        Config.SQLALCHEMY_DATABASE_URI = f"sqlite:///{self._db_file.name}"
        self.app = create_app()
        limiter.reset()
        self.client = self.app.test_client()
        # /api/prediction needs a login: log in as the seeded demo user.
        r = self.client.post("/api/auth/login", json={"username": "Zane", "password": "goforgold"})
        self.assertEqual(r.status_code, 200, r.get_json())
        self.client.environ_base["HTTP_AUTHORIZATION"] = f"Bearer {r.get_json()['token']}"

    def tearDown(self):
        with self.app.app_context():
            from models import db
            db.session.remove()
            db.engine.dispose()
        os.unlink(self._db_file.name)

    def _get_prediction(self):
        r = self.client.get("/api/prediction")
        self.assertEqual(r.status_code, 200, r.get_json())
        return r.get_json()

    def _archive_active_plan(self):
        with self.app.app_context():
            from models import Plan, db
            Plan.query.filter_by(status="active").update({"status": "archived"})
            db.session.commit()

    # Test 1: returns 200 with all three stations
    def test_returns_all_three_stations(self):
        data = self._get_prediction()
        self.assertEqual(set(data), {"stations", "assumptions", "note"})
        self.assertEqual(set(data["stations"]), set(MAX_POINTS))
        for key, station in data["stations"].items():
            self.assertEqual(set(station), STATION_FIELDS, key)

    # Test 2: each station's points stay between 0 and its max
    def test_points_within_each_station_max(self):
        data = self._get_prediction()
        for key, max_pts in MAX_POINTS.items():
            station = data["stations"][key]
            with self.subTest(station=key):
                self.assertEqual(station["maxPts"], max_pts)
                self.assertTrue(0 <= station["currentPts"] <= max_pts)
                self.assertTrue(0 <= station["predictedPts"] <= max_pts)

    # Uses the seeded demo plan (4 weeks, 5 sessions a week) when there is one
    def test_uses_active_plan(self):
        assumptions = self._get_prediction()["assumptions"]
        self.assertFalse(assumptions["usedDefaults"])
        self.assertEqual(assumptions["weeks"], 4)
        self.assertEqual(assumptions["sessionsPerWeek"], 5)
        self.assertTrue(0 <= assumptions["adherencePct"] <= 100)

    # Test 3: still works when the user has no active plan
    def test_works_without_active_plan(self):
        self._archive_active_plan()
        data = self._get_prediction()
        self.assertTrue(data["assumptions"]["usedDefaults"])
        self.assertEqual(set(data["stations"]), set(MAX_POINTS))

    # The prediction starts from the user's latest reading
    def test_uses_latest_station_reading(self):
        r = self.client.put("/api/stations", json={"pushUps": 50, "sitUps": 48, "runSeconds": 640})
        self.assertEqual(r.status_code, 200)
        stations = self._get_prediction()["stations"]
        self.assertEqual(stations["pushUps"]["current"], 50)
        self.assertEqual(stations["sitUps"]["current"], 48)
        self.assertEqual(stations["runSeconds"]["current"], 640)


class PredictModelCapsTests(unittest.TestCase):
    """predict_future_scores on its own, no database needed."""

    def assertInsideCaps(self, result):
        checks = {
            "pushups": result["predicted_pushups"],
            "situps": result["predicted_situps"],
            "run_seconds": result["predicted_run_seconds"],
        }
        for name, value in checks.items():
            low, high = OUTPUT_LIMITS[name]
            with self.subTest(output=name, value=value):
                self.assertTrue(low <= value <= high)

    def test_normal_inputs_inside_caps(self):
        self.assertInsideCaps(predict_future_scores(NORMAL_INPUTS))

    # Test 4: extreme inputs stay inside the caps
    def test_extreme_high_inputs_are_capped(self):
        # Without the caps this predicted ~71 push-ups and a 7:25 run
        result = predict_future_scores({
            **NORMAL_INPUTS,
            "current_pushups": 99, "current_situps": 99, "current_runtime": 300,
            "training_frequency": 7, "training_duration": 52, "adherence_pct": 100,
        })
        self.assertInsideCaps(result)
        self.assertEqual(result["predicted_pushups"], OUTPUT_LIMITS["pushups"][1])

    def test_extreme_low_inputs_are_capped(self):
        result = predict_future_scores({
            **NORMAL_INPUTS,
            "age": 60, "current_pushups": 0, "current_situps": 0, "current_runtime": 3600,
            "training_frequency": 0, "training_duration": 1, "adherence_pct": 0,
        })
        self.assertInsideCaps(result)

    def test_bad_inputs_raise_value_error(self):
        bad = [
            {"age": 70},
            {"age": None},
            {"age": "abc"},
            {"age": True},
            {"adherence_pct": 150},
            {"training_frequency": 8},
            {"current_runtime": 10},
        ]
        for change in bad:
            with self.subTest(change=change), self.assertRaises(ValueError):
                predict_future_scores({**NORMAL_INPUTS, **change})


if __name__ == "__main__":
    unittest.main()