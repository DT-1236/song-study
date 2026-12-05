"""Moving a token boundary Sudachi puts in the wrong place.

青き線 ("blue line", with き the classical adjective ending on 青) comes back
as 青 + き線, because き線 is a dictionary word of its own (饋線, an
electrical feeder line). Re-tokenizing the pair with the boundary moved
gives 青き + 線.

A dictionary word spanning a boundary can misplace any of them, not only a
classical adjective's ending; that ending is where Sudachi loses often
enough to matter, and where its own 文語形容詞 tag says whether the repair
worked. Each rule in `_PAIR_RULES` decides which pair it applies to and what
its new boundary must look like; _move_boundary does the re-tokenizing for
all of them, and only ever takes characters from a token with no dictionary
entry of its own.

A rule in `_SINGLE_RULES` splits one token instead: a title that is a
sentence (走れメロス) comes back as one proper noun, but its words are what
a learner studies.
"""

from __future__ import annotations

from collections.abc import Callable

from sudachipy import tokenizer as sudachi_tokenizer

# The classical (文語) adjective endings that can end up glued to the noun
# after them: 青き線, 青く咲く, 青し.
_ADJECTIVE_ENDINGS = ("き", "く", "し")


def _is_dictionary_word(morpheme) -> bool:
    """Whether JMDict has `morpheme` as a headword, as written or under its
    dictionary form."""
    # Imported here: app.glosses builds on app.tokenization, which builds on
    # this module.
    from app.glosses import is_headword

    return any(
        is_headword(form) for form in (morpheme.surface(), morpheme.normalized_form())
    )


def _move_boundary(
    left, right, chars: int, tokenize: Callable, accept: Callable
) -> list | None:
    """`left` and `right` re-tokenized with `chars` characters of `right`
    moved onto `left`, if that makes `left` a single morpheme `accept`
    accepts and leaves a rest that Sudachi knows. None otherwise.

    `right` has to be a word JMDict doesn't have, or its own split is the
    likelier reading: 赤きつね is 赤 + きつね ("fox"), not 赤き + つね."""
    if _is_dictionary_word(right):
        return None
    head = tokenize(left.surface() + right.surface()[:chars])
    rest = tokenize(right.surface()[chars:])
    if len(head) != 1 or not accept(head[0]):
        return None
    if not rest or any(morpheme.is_oov() for morpheme in head + rest):
        return None
    return head + rest


def _classical_adjective(left, right, tokenize: Callable) -> list | None:
    """`left` and `right` re-split with the classical adjective ending that
    starts `right` moved onto `left`: 青 + き線 becomes 青き + 線."""
    if right.surface()[0] not in _ADJECTIVE_ENDINGS:
        return None
    return _move_boundary(
        left,
        right,
        1,
        tokenize,
        lambda morpheme: (
            morpheme.part_of_speech()[0] == "形容詞"
            and morpheme.part_of_speech()[4].startswith("文語形容詞")
        ),
    )


# A part of speech that makes a proper noun a sentence: 会いに行こう and
# 走れメロス are titles, but 東京駅 and 蜘蛛の糸 are only names.
_SENTENCE_POS = frozenset({"動詞", "助動詞"})


def _sentence_title(morpheme) -> list | None:
    """`morpheme` split into its words, if it's a proper noun that's a
    sentence. JMDict has no entry for such a title (会いに行こう, 走れメロス)."""
    if tuple(morpheme.part_of_speech()[:2]) != ("名詞", "固有名詞"):
        return None
    pieces = list(morpheme.split(sudachi_tokenizer.Tokenizer.SplitMode.B))
    if not any(piece.part_of_speech()[0] in _SENTENCE_POS for piece in pieces):
        return None
    # The title itself is dropped here, and isn't offered back as a phrase:
    # merging would hide its words for no gloss. app.phrase_merge still
    # offers one that is a JMDict headword. To show the title in the gloss,
    # store it on the first piece's token: Sudachi has only its reading, and
    # JMnedict has an English name for some famous works (走れメロス as
    # "Run, Melos!") but not for most.
    return pieces


_PAIR_RULES = (_classical_adjective,)
_SINGLE_RULES = (_sentence_title,)


def repair_boundaries(morphemes: list, tokenize: Callable) -> list[tuple[int, object]]:
    """Each of `morphemes` with its character offset in the text, after moving
    every boundary a pair rule repairs and splitting every token a single
    rule splits. `tokenize` turns one word's text into morphemes, for trying
    a boundary out."""
    repaired: list[tuple[int, object]] = []
    i = 0
    while i < len(morphemes):
        left = morphemes[i]
        new_split = None
        if i + 1 < len(morphemes):
            right = morphemes[i + 1]
            new_split = next(
                (
                    split
                    for rule in _PAIR_RULES
                    if (split := rule(left, right, tokenize))
                ),
                None,
            )
        if new_split is None:
            new_split = [left]
            i += 1
        else:
            i += 2
        # A re-tokenized or split morpheme's offsets start over, so each one
        # is counted from the start of the morphemes it replaces instead.
        offset = left.begin()
        # A single rule runs on what a pair rule gave back, but not again on
        # its own pieces.
        for morpheme in new_split:
            pieces = next(
                (split for rule in _SINGLE_RULES if (split := rule(morpheme))),
                [morpheme],
            )
            for piece in pieces:
                repaired.append((offset, piece))
                offset += len(piece.surface())
    return repaired
