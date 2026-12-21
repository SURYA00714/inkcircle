from app.routes.admin import admin_bp
from app.routes.ai import ai_bp
from app.routes.analytics import analytics_bp
from app.routes.auth import auth_bp
from app.routes.community import community_bp
from app.routes.health import health_bp
from app.routes.writings import writings_bp


def register_blueprints(app):
    app.register_blueprint(health_bp)
    app.register_blueprint(auth_bp)
    app.register_blueprint(writings_bp)
    app.register_blueprint(ai_bp)
    app.register_blueprint(community_bp)
    app.register_blueprint(admin_bp)
    app.register_blueprint(analytics_bp)
