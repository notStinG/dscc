"""
Log in / sign up, and working out who is making each request.
 
How it works:
- Passwords are stored as salted hashes (werkzeug), never as plain text.
- Logging in or signing up returns a signed token. The React app keeps it in
  localStorage and sends it back on every request as
      Authorization: Bearer <token>
- @login_required checks that token and puts the user in g.user.
 
Nothing here needs an extra package: werkzeug and itsdangerous come with Flask.
"""
 
from datetime import date
from functools import wraps
 
from flask import Blueprint, current_app, g, jsonify, request
from itsdangerous import BadSignature, SignatureExpired, URLSafeTimedSerializer
from sqlalchemy import func
from werkzeug.security import check_password_hash, generate_password_hash
 
from extensions import limiter
from models import Result, User, db
from services import today_sg
 
auth = Blueprint("auth", __name__)
 
TOKEN_MAX_AGE = 60 * 60 * 24 * 30  # 30 days, then the user logs in again
BAD_LOGIN = "Wrong username or password."
 
 
# Tokens
 
def _serializer():
    return URLSafeTimedSerializer(current_app.config["SECRET_KEY"], salt="gfg-auth")
 
 
def make_token(user):
    return _serializer().dumps({"uid": user.id})
 
 
def user_from_token(token):
    try:
        data = _serializer().loads(token, max_age=TOKEN_MAX_AGE)
    except (BadSignature, SignatureExpired):
        return None
    uid = data.get("uid") if isinstance(data, dict) else None
    return db.session.get(User, uid) if isinstance(uid, int) else None
 
 
def login_required(view):
    """Rejects the request with 401 unless it carries a valid token."""
 
    @wraps(view)
    def wrapper(*args, **kwargs):
        header = request.headers.get("Authorization", "")
        token = header[7:].strip() if header.lower().startswith("bearer ") else ""
        user = user_from_token(token) if token else None
        if user is None:
            return jsonify({"error": "Please log in again."}), 401
        g.user = user
        return view(*args, **kwargs)
 
    return wrapper
 
 
# Passwords
 
def set_password(user, password):
    user.password_hash = generate_password_hash(password)
 
 
def password_ok(user, password):
    return bool(user.password_hash) and check_password_hash(user.password_hash, password)
 
 
def find_user(username):
    """Usernames are matched without caring about upper/lower case."""
    return User.query.filter(func.lower(User.username) == username.lower()).first()
 
 
# Validation (mirrors checkAccount / checkBaseline in LoginPage.jsx)
 
def _text(data, key, low, high, label):
    value = data.get(key)
    value = value.strip() if isinstance(value, str) else ""
    if not low <= len(value) <= high:
        raise ValueError(f"{label} must be {low}–{high} characters.")
    return value
 
 
def _number(data, key, low, high, label, whole=True):
    value = data.get(key)
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise ValueError(f"Enter your {label}.")
    if whole and isinstance(value, float) and not value.is_integer():
        raise ValueError(f"{label.capitalize()} must be a whole number.")
    if not low <= value <= high:
        raise ValueError(f"{label.capitalize()} must be between {low} and {high}.")
    return int(value) if whole else float(value)
 
 
def _optional_date(data, key):
    value = data.get(key)
    if not value:
        return None
    try:
        return date.fromisoformat(str(value))
    except ValueError:
        raise ValueError("Next IPPT date must be a valid date.")
 
 
def _str(data, key):
    value = data.get(key)
    return value if isinstance(value, str) else ""
 
 
def _user_json(user):
    return {"id": user.id, "username": user.username}
 
 
# Routes
 
@auth.post("/auth/signup")
@limiter.limit("10 per minute")
def signup():
    data = request.get_json(silent=True) or {}
    try:
        username = _text(data, "username", 3, 50, "Username")
        password = _str(data, "password")
        if len(password) < 8:
            raise ValueError("Password needs at least 8 characters.")
        user = User(
            username=username,
            age=_number(data, "age", 16, 60, "age"),
            height_cm=_number(data, "height_cm", 120, 220, "height", whole=False),
            weight_kg=_number(data, "weight_kg", 35, 200, "weight", whole=False),
            pushups_baseline=_number(data, "pushups_baseline", 0, 99, "push-ups"),
            situps_baseline=_number(data, "situps_baseline", 0, 99, "sit-ups"),
            run_2_4km_baseline_sec=_number(data, "run_2_4km_baseline_sec", 300, 3600, "2.4 km time"),
            test_date=_optional_date(data, "test_date"),
            injury_notes=_str(data, "injury_notes").strip()[:1000] or None,
        )
    except ValueError as e:
        return jsonify({"error": str(e)}), 400
 
    if find_user(username):
        return jsonify({"error": "That username is already taken."}), 409
 
    set_password(user, password)
    db.session.add(user)
    db.session.flush()
    # The baseline is the first reading, so Home and Stats have something to show.
    db.session.add(
        Result(
            user_id=user.id,
            taken_on=today_sg(),
            pushups=user.pushups_baseline,
            situps=user.situps_baseline,
            run_seconds=user.run_2_4km_baseline_sec,
        )
    )
    db.session.commit()
    return jsonify({"token": make_token(user), "user": _user_json(user)}), 201
 
 
@auth.post("/auth/login")
@limiter.limit("10 per minute")
def login():
    data = request.get_json(silent=True) or {}
    username = _str(data, "username").strip()
    password = _str(data, "password")
    user = find_user(username) if username else None
    if user is None or not password_ok(user, password):
        return jsonify({"error": BAD_LOGIN}), 401
    return jsonify({"token": make_token(user), "user": _user_json(user)})
 
 
@auth.get("/auth/me")
@login_required
def me():
    return jsonify({"user": _user_json(g.user)})