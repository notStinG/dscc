"""Endpoints used by the React app (Home/src/api/realApi.js).
Every route except /health needs a login token and works on that user's data."""

from flask import Blueprint, current_app, g, jsonify, request

from auth import login_required
from extensions import ai_limit, limiter
from services import (
    active_plan,
    build_home,
    build_prediction,
    build_stats,
    create_first_plan,
    plan_to_frontend,
    request_plan_change,
    save_stations,
    set_day_done,
)

ui = Blueprint("ui", __name__)


@ui.get("/health")
@limiter.exempt
def health():
    return jsonify({"ok": True})


@ui.get("/home")
@login_required
def home():
    return jsonify(build_home(g.user))


@ui.put("/stations")
@login_required
def stations():
    try:
        return jsonify(save_stations(g.user, request.get_json(silent=True) or {}))
    except ValueError as e:
        return jsonify({"error": str(e)}), 400


@ui.get("/plan")
@login_required
def plan():
    current = active_plan(g.user)
    if current is None:
        # The Plan page shows a "Create my plan" button for this.
        return jsonify({"error": "No active plan yet.", "username": g.user.username}), 404
    return jsonify(plan_to_frontend(current))

@ui.post("/plan")
@login_required
@ai_limit
def plan_create():
    try:
        plan, created = create_first_plan(g.user)
    except Exception:
        current_app.logger.exception("First plan failed")
        return jsonify(
            {"error": "AI plan generation is temporarily unavailable, please try again shortly."}
        ), 502
    return jsonify(plan), 201 if created else 200
 

@ui.patch("/plan/days/<day>")
@login_required
def plan_day(day):
    current = active_plan(g.user)
    if current is None:
        return jsonify({"error": "No active plan yet."}), 404
    done = (request.get_json(silent=True) or {}).get("done")
    if not isinstance(done, bool):
        return jsonify({"error": "done must be true or false"}), 400
    try:
        return jsonify(set_day_done(current, day, done))
    except LookupError as e:
        return jsonify({"error": str(e)}), 404


@ui.post("/plan/change")
@login_required
@ai_limit
def plan_change():
    data = request.get_json(silent=True) or {}
    try:
        return jsonify(request_plan_change(g.user, data.get("reasons"), data.get("other")))
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    except Exception:
        current_app.logger.exception("Plan change failed")
        return jsonify(
            {"error": "AI plan generation is temporarily unavailable, please try again shortly."}
        ), 502

@ui.get("/prediction")
@login_required
def prediction():
    try:
        return jsonify(build_prediction(g.user))
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
    except Exception:
        current_app.logger.exception("Prediction failed")
        return jsonify({"error": "Score prediction is unavailable right now."}), 503

@ui.get("/stats")
@login_required
def stats():
    return jsonify(build_stats(g.user))
