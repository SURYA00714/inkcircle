import logging
import os

from dotenv import load_dotenv
from flask import Flask

from app.config import CONFIG_MAP
from app.errors import register_error_handlers
from app.extensions import cors, db, jwt, limiter, migrate
from app.routes import register_blueprints


def create_app(config_name: str | None = None) -> Flask:
    load_dotenv()
    env = config_name or os.environ.get("FLASK_ENV", "development")
    config_cls = CONFIG_MAP.get(env, CONFIG_MAP["development"])

    app = Flask(__name__)
    app.config.from_object(config_cls)

    logging.basicConfig(
        level=getattr(logging, app.config.get("LOG_LEVEL", "INFO"), logging.INFO),
        format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    )

    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    limiter.init_app(app)
    cors.init_app(
        app,
        resources={r"/api/*": {"origins": app.config["CORS_ORIGINS"]}},
        supports_credentials=True,
    )

    from app import models  # noqa: F401

    if app.config.get("STORAGE_MODE") == "local" and app.config.get("LOCAL_STORAGE_PATH"):
        os.makedirs(os.path.join(app.instance_path, app.config["LOCAL_STORAGE_PATH"]), exist_ok=True)

    register_blueprints(app)
    register_error_handlers(app)

    @app.cli.command("seed")
    def seed_command():
        """Seed initial accounts, sample writings across genres, and analytics."""
        from app.seed import seed_initial_data

        seed_initial_data()
        print("InkCircle initial content seeded successfully.")

    return app
