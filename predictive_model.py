import os

MODEL_PATH = os.path.join(os.path.dirname(__file__), "ippt_models.joblib")

BETA_NOTE = ("Beta estimate only. Not a guarantee of your IPPT result. "
             "Accuracy will improve as real training data is collected.")

# Allowed range for each model input: (lowest, highest).
# The current_* ranges match save_stations() in services.py, so any
# reading the app has stored is always accepted here.
INPUT_LIMITS = {
    "age": (16, 60),
    "current_pushups": (0, 99),
    "current_situps": (0, 99),
    "current_runtime": (300, 3600),   # seconds
    "training_frequency": (0, 7),     # sessions per week
    "training_duration": (1, 52),     # weeks
    "adherence_pct": (0, 100),
}

# Allowed range for each prediction. The linear models keep going in a
# straight line, so without these they can predict e.g. 71 push-ups.
# 60 reps is the top row of pushup.csv / situp.csv.
# 8:30 is already full marks, so anything faster changes nothing.
OUTPUT_LIMITS = {
    "pushups": (0, 60),
    "situps": (0, 60),
    "run_seconds": (480, 1200),       # 8:00 to 20:00
}
_bundle = None


def _load():
    """Load the models on first use, so a pr stop the whole app from starting"""
    import joblib
    global _bundle
    if _bundle is None:
        _bundle = joblib.load(MODEL_PATH)
    return _bundle

def _clamp(value, low, high):
    return max(low, min(high, value))


def _validate(user, features):
    """Returns the inputs as floats, or raises ValueError explaining what is wrong."""
    missing = [f for f in features if user.get(f) is None]
    if missing:
        raise ValueError(f"Missing fields: {missing}")

    clean = {}
    for f in features:
        value = user[f]
        # bool is a subclass of int in Python, so reject it explicitly
        if isinstance(value, bool):
            raise ValueError(f"{f} must be a number")
        try:
            value = float(value)
        except (TypeError, ValueError):
            raise ValueError(f"{f} must be a number")

        low, high = INPUT_LIMITS.get(f, (float("-inf"), float("inf")))
        if not low <= value <= high:
            raise ValueError(f"{f} must be between {low} and {high}")
        clean[f] = value
    return clean


def _predict_one(models, name, row):
    raw = float(models[name].predict(row)[0])
    low, high = OUTPUT_LIMITS[name]
    return _clamp(round(raw), low, high)


def predict_future_scores(user):
    """user: dict with age, current_pushups, current_situps,
    current_runtime (seconds), training_frequency (planned sessions per
    week), training_duration (weeks), adherence_pct (0-100)."""
    import pandas as pd
    bundle = _load()
    features, models = bundle["features"], bundle["models"]

    missing = [f for f in features if f not in user]
    if missing:
        raise ValueError(f"Missing fields: {missing}")

    row = pd.DataFrame([{f: float(user[f]) for f in features}])

    pushups = max(0, round(float(models["pushups"].predict(row)[0])))
    situps = max(0, round(float(models["situps"].predict(row)[0])))
    run = max(300, round(float(models["run_seconds"].predict(row)[0])))

    return {
        "predicted_pushups": pushups,
        "predicted_situps": situps,
        "predicted_run_seconds": run,
        "predicted_run_time": f"{run // 60}:{run % 60:02d}",
        "note": BETA_NOTE,
    }
