from flask import Flask, jsonify
from sqlalchemy import inspect, text
from flask_cors import CORS
from werkzeug.middleware.proxy_fix import ProxyFix

from auth import auth
from config import Config
from extensions import limiter
from models import db
from routes import api
from seed import ensure_demo_password, seed_demo_data
from ui_routes import ui


def _add_missing_columns():
    """db.create_all() makes new tables but never changes existing ones, so a
    database made before login existed (dev.db, Neon) gets password_hash here."""
    columns = {c["name"] for c in inspect(db.engine).get_columns("users")}
    if "password_hash" not in columns:
        with db.engine.begin() as conn:
            conn.execute(text("ALTER TABLE users ADD COLUMN password_hash VARCHAR(255)"))

def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)

    db.init_app(app)
    limiter.init_app(app)
    CORS(app, origins=app.config["CORS_ORIGINS"])
    app.register_blueprint(api, url_prefix="/api")
    app.register_blueprint(ui, url_prefix="/api")
    app.register_blueprint(auth, url_prefix="/api")

    @app.errorhandler(429)
    def too_many_requests(_error):
        return jsonify({"error": "Too many requests. Please wait a bit and try again."}), 429

    with app.app_context():
        db.create_all()
        _add_missing_columns()
        seed_demo_data()
        ensure_demo_password()
        
    return app


if __name__ == "__main__":
    app = create_app()
    app.run(debug=True)
