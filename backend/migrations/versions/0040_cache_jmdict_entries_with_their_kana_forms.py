"""cache JMDict entries with their kana forms

A JMDict gloss's entries now keep their kana forms, with their priority tags
and the spellings each is restricted to, so a word's frequency band comes
from its cached gloss. Every JMDict gloss cached without them is dropped and
its tokens unlinked, to be glossed again on the next load.

Revision ID: 0040
Revises: 0039
Create Date: 2026-12-04 00:00:00.000000

"""

from collections.abc import Sequence

from alembic import op
from sqlalchemy import text

# revision identifiers, used by Alembic.
revision: str = "0040"
down_revision: str | Sequence[str] | None = "0039"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

# A JMDict gloss has at least one entry (an empty one is 'jmdict_miss' since
# 0021), and its entries all have the same shape, so the first one tells.
_WITHOUT_KANA_FORMS = """
    SELECT id FROM gloss_lookups
    WHERE source = 'jmdict' AND NOT (entries -> 0) ? 'kana_forms'
"""


def upgrade() -> None:
    """Upgrade schema."""
    conn = op.get_bind()
    conn.execute(
        text(
            "UPDATE tokens SET gloss_lookup_id = NULL "
            f"WHERE gloss_lookup_id IN ({_WITHOUT_KANA_FORMS})"
        )
    )
    conn.execute(text(f"DELETE FROM gloss_lookups WHERE id IN ({_WITHOUT_KANA_FORMS})"))


def downgrade() -> None:
    """Downgrade schema."""
    # Nothing to restore: the rows were only a cache, and the old code reads
    # the new shape, ignoring the kana forms.
