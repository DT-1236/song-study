"""The guard that keeps tests, and each pytest-xdist worker, off any database
that could be the app's own."""

import os
import subprocess
import sys

import pytest
from sqlalchemy.engine import make_url

from app import db
from tests.support import BACKEND_DIR, XDIST_WORKER, _test_database_url, engine

BASE = "postgresql+psycopg2://u:p@localhost:5432/"
APP = BASE + "song_study"


def test_without_a_worker_the_test_database_is_used_as_given():
    assert _test_database_url(BASE + "song_study_test", APP, None) == (
        BASE + "song_study_test"
    )


def test_a_worker_gets_its_id_before_the_test_suffix():
    assert _test_database_url(BASE + "song_study_test", APP, "gw0") == (
        BASE + "song_study_gw0_test"
    )


@pytest.mark.parametrize("worker", [None, "gw0"])
@pytest.mark.parametrize(
    "test_db",
    [
        # Would pass as `song_study_gw0_test` if a worker id were appended
        # with a `_test` before the base was checked.
        "song_study",
        "song_study_testing",
        "",
    ],
)
def test_a_base_not_ending_in_test_is_refused(test_db, worker):
    with pytest.raises(RuntimeError):
        _test_database_url(BASE + test_db, APP, worker)


def test_the_apps_own_database_is_refused_even_if_it_ends_in_test():
    with pytest.raises(RuntimeError):
        _test_database_url(BASE + "song_study_test", BASE + "song_study_test", None)


def test_a_worker_database_that_is_the_apps_own_is_refused():
    with pytest.raises(RuntimeError):
        _test_database_url(
            BASE + "song_study_test", BASE + "song_study_gw0_test", "gw0"
        )


def test_an_unset_test_database_is_refused():
    with pytest.raises(RuntimeError):
        _test_database_url(None, APP, "gw0")


def test_a_worker_id_that_could_alter_the_name_is_refused():
    with pytest.raises(RuntimeError):
        _test_database_url(BASE + "song_study_test", APP, 'gw0"; DROP')


def test_the_apps_engine_is_this_processs_test_database():
    # Under -n this runs in a worker, which inherits the same environment as
    # the process that started it.
    expected = _test_database_url(os.environ["TEST_DATABASE_URL"], None, XDIST_WORKER)
    assert db.engine() is engine
    assert engine.url.database == make_url(expected).database
    assert engine.url.database != make_url(os.environ["DATABASE_URL"]).database


def test_the_engine_cant_be_pointed_elsewhere_once_built():
    with pytest.raises(RuntimeError):
        db.use_database(os.environ["DATABASE_URL"])
    assert db.engine() is engine


def _run_fresh(code: str, worker: str | None) -> subprocess.CompletedProcess:
    """Run `code` in a new Python process, as pytest-xdist worker `worker`
    (None for none), with this one's environment otherwise."""
    env = {k: v for k, v in os.environ.items() if k != "PYTEST_XDIST_WORKER"}
    if worker is not None:
        env["PYTEST_XDIST_WORKER"] = worker
    return subprocess.run(
        [sys.executable, "-c", code],
        cwd=BACKEND_DIR,
        env=env,
        capture_output=True,
        text=True,
        timeout=60,
        check=False,
    )


@pytest.mark.parametrize("worker", [None, "gw7"])
def test_a_new_process_gets_the_test_database_whatever_it_imported_first(worker):
    # Builds the engine without connecting, so nothing reaches either database.
    result = _run_fresh(
        "from app import main, db; import tests.support; print(db.engine().url.database)",
        worker,
    )
    assert result.returncode == 0, result.stderr
    expected = _test_database_url(os.environ["TEST_DATABASE_URL"], None, worker)
    assert result.stdout.strip() == make_url(expected).database


def test_importing_support_after_the_engine_is_built_is_refused():
    result = _run_fresh("from app import db; db.engine(); import tests.support", None)
    assert result.returncode != 0
    assert "already built" in result.stderr
