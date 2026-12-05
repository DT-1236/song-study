"""How common a word is, by the dictionaries' own frequency data: JMDict's
priority tags for the word, and KANJIDIC2's frequency ranks for its kanji.
New words enroll most common first (see cards.enrollment_order).
"""

from __future__ import annotations

from collections.abc import Sequence
from typing import TYPE_CHECKING

from app.glosses import get_raw_conn, gloss_entries, picked_entries
from app.tokenization import is_kanji

if TYPE_CHECKING:
    from app.cards import HarvestedWord

# JMDict's "common" tags other than the nf bands. A word with one of these but
# no nf band is still among JMDict's common words: the newspaper count the
# bands come from skips many basic ones (君, する, ずっと).
_COMMON_TAGS = frozenset({"ichi1", "news1", "spec1", "spec2", "gai1"})

# A word marked common but with no nf band, which ranks ahead of every band.
COMMON_UNRANKED_BAND = 0
# A word tagged only news2, ichi2 or gai2.
_LESS_COMMON_BAND = 49
# A word with no tag, or no JMDict entry at all.
UNTAGGED_BAND = 50

# A kanji KANJIDIC2 has but doesn't rank: rarer than the 2,500 it does.
UNRANKED_KANJI = 2501


def _band(tags: set[str]) -> int:
    """The frequency band JMDict's priority `tags` for one entry put a word in,
    lower being more common."""
    nf = [int(tag[2:]) for tag in tags if tag.startswith("nf")]
    if nf:
        return min(nf)
    if tags & _COMMON_TAGS:
        return COMMON_UNRANKED_BAND
    return _LESS_COMMON_BAND if tags else UNTAGGED_BAND


def jmdict_bands(conn, words: Sequence[HarvestedWord]) -> list[int]:
    """The frequency band of each of `words`, in the same order: nf01-nf48's
    number, else COMMON_UNRANKED_BAND, a band past nf48, or UNTAGGED_BAND.
    Lower is more common. A word's gloss is looked up and cached first if it
    isn't cached yet.

    The tags of both the word's spelling and its reading count, since JMDict
    can tag only one of them (抱きしめる's kana form is nf47, its kanji form
    untagged). With several entries spelled and read alike, the most common
    one counts; with an `idseq`, only that entry does."""
    lookups = gloss_entries(
        conn,
        [((w.key.lookup_form, w.key.reading), w.alt_lookup_form) for w in words],
        only_tags=True,
    )
    bands = []
    for w in words:
        entries, source = lookups[(w.key.lookup_form, w.key.reading)]
        # Only a found JMDict lookup's entries are JMDict entries. Each
        # carries the tags of the forms its lookup matched, under whichever
        # spelling, the word's own or its alternate, that lookup found.
        matched = picked_entries(entries, w.key.idseq) if source == "jmdict" else []
        bands.append(
            min(
                # A row that older code cached after migration 0040 ran (a
                # server still on the old code during a deploy) has no
                # matched_pri. It counts as untagged: the band only orders
                # enrolling, so that's better than a failed session.
                (_band(set(e.get("matched_pri") or ())) for e in matched),
                default=UNTAGGED_BAND,
            )
        )
    return bands


def rarest_kanji_ranks(forms: Sequence[str]) -> list[int]:
    """For each of `forms`, in the same order, the KANJIDIC2 frequency rank of
    its least used kanji (UNRANKED_KANJI for one KANJIDIC2 doesn't rank), or 0
    if it has none. A character KANJIDIC2 has no entry for, which is the
    repeat mark 々, doesn't count."""
    literals = sorted({ch for form in forms for ch in form if is_kanji(ch)})
    ranks = {
        literal: int(freq) if freq else UNRANKED_KANJI
        for literal, freq in get_raw_conn().execute(
            # KANJIDIC2 stores freq as text.
            "SELECT literal, freq FROM character WHERE literal IN "
            f"({','.join('?' * len(literals))})",
            literals,
        )
    }
    return [max((ranks[ch] for ch in form if ch in ranks), default=0) for form in forms]
