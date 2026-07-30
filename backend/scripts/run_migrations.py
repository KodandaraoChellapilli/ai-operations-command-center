import sys
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import inspect

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.database.session import engine


def run_migrations() -> None:
    alembic_cfg = Config("alembic.ini")

    with engine.connect() as connection:
        inspector = inspect(connection)
        table_names = set(inspector.get_table_names())
        has_alembic_version = "alembic_version" in table_names

    if not has_alembic_version and table_names:
        command.stamp(alembic_cfg, "head")

    command.upgrade(alembic_cfg, "head")


if __name__ == "__main__":
    run_migrations()
