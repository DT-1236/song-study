import json
import os
import threading

from sqlalchemy import Engine, create_engine, text

from app.env import load_env

load_env()

_engine: Engine | None = None
# Requests and processing jobs run on threads of their own, and two of them
# building an engine at once would leave one pool unused.
_engine_lock = threading.Lock()


def use_database(url: str) -> None:
    """Build engine() for `url` instead of DATABASE_URL. Refused once the
    engine is built, since something may already have used the database it
    was built for."""
    global _engine
    with _engine_lock:
        if _engine is not None:
            raise RuntimeError(
                f"The engine is already built, for {_engine.url.database!r}."
            )
        # create_engine doesn't connect, so this reaches no database yet.
        _engine = create_engine(url)


def engine() -> Engine:
    """The app's engine: the one use_database built, or else one for
    DATABASE_URL. Built on first use, so importing the app connects
    nowhere."""
    global _engine
    with _engine_lock:
        if _engine is None:
            _engine = create_engine(os.environ["DATABASE_URL"])
        return _engine


def json_param(value) -> str | None:
    """`value` as JSON text for a JSONB parameter, with None kept as SQL
    NULL rather than turned into a JSON null."""
    return None if value is None else json.dumps(value)


DOCUMENT_COLUMNS = (
    "id, title, text, youtube_video_id, lrclib_uri, lrclib_replaces_text, lrclib_failure, "
    # Ages are measured by the database's clock, which also set the
    # timestamps, so a skew between it and the app's clock can't show.
    "now() - lrclib_checked_at AS lrclib_checked_age, "
    "now() - lrclib_failed_at AS lrclib_failed_age, "
    # Timings and edits only apply to the text they were made for.
    "CASE WHEN lrclib_lines_text = text THEN lrclib_lines END AS lrclib_lines, "
    "CASE WHEN edited_lines_text = text THEN edited_lines END AS edited_lines, created_at"
)


def owned_document_row(conn, id: int, user_id: int, for_update: bool = False):
    """The row of the user's document; None if they have no such document."""
    query = f"SELECT {DOCUMENT_COLUMNS} FROM documents WHERE id = :id AND owner_id = :owner_id"
    if for_update:
        query += " FOR UPDATE"
    return conn.execute(text(query), {"id": id, "owner_id": user_id}).one_or_none()
