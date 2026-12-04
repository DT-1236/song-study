"""How common a word is, and the order new words enroll in by it.

The expected bands are JMDict's own tags as jamdict-data pins them."""

from __future__ import annotations

from app.cards import HarvestedWord, enrollment_order
from app.commonness import (
    COMMON_UNRANKED_BAND,
    UNRANKED_KANJI,
    UNTAGGED_BAND,
    jmdict_bands,
    rarest_kanji_ranks,
)
from tests.support import grammar_key, word_key


def _word(key, occurrences: int = 1, first_position: int = 0, alt: str | None = None):
    return HarvestedWord(key, alt, occurrences, first_position)


def _band(conn, lookup_form: str, reading: str, idseq: int | None = None) -> int:
    [band] = jmdict_bands(conn, [_word(word_key(lookup_form, reading, idseq))])
    return band


# Bands


def test_a_word_marked_common_without_an_nf_band_ranks_ahead_of_every_band(db_conn):
    # 君 is ichi1 only: the newspaper count the nf bands come from skips it.
    assert _band(db_conn, "君", "きみ") == COMMON_UNRANKED_BAND


def test_a_word_has_its_nf_band(db_conn):
    assert _band(db_conn, "夢", "ゆめ") == 2


def test_an_nf_band_wins_over_a_bare_common_tag(db_conn):
    # 消える is ichi1 as well as nf39.
    assert _band(db_conn, "消える", "きえる") == 39


def test_the_reading_s_tags_count_when_the_spelling_has_none(db_conn):
    # 抱きしめる's kanji form is untagged; だきしめる is nf47.
    assert _band(db_conn, "抱きしめる", "だきしめる") == 47


def test_an_untagged_word_ranks_last(db_conn):
    assert _band(db_conn, "煌めく", "きらめく") == UNTAGGED_BAND


def test_a_word_with_no_jmdict_entry_ranks_last(db_conn):
    assert _band(db_conn, "無い言葉", "ないことば") == UNTAGGED_BAND


def test_the_alternate_spelling_is_tried_when_the_word_s_own_matches_nothing(db_conn):
    [band] = jmdict_bands(db_conn, [_word(word_key("無い言葉", "ゆめ"), alt="夢")])
    assert band == 2


def test_the_alternate_spelling_isn_t_tried_when_the_word_s_own_matches(db_conn):
    # 藍 is nf18; 愛, read あい too, is nf02.
    [band] = jmdict_bands(db_conn, [_word(word_key("藍", "あい"), alt="愛")])
    assert band == 18


def test_a_kana_word_takes_its_most_common_entry(db_conn):
    # たい is 対 (ichi1), 帯 (nf09), 鯛 (nf30) and 他意 (nf37), among others.
    assert _band(db_conn, "たい", "たい") == COMMON_UNRANKED_BAND


def test_a_word_keyed_by_its_entry_takes_only_that_entry_s_band(db_conn):
    assert _band(db_conn, "たい", "たい", idseq=1406940) == 37  # 他意


def test_another_spelling_s_tags_don_t_count(db_conn):
    # 厩, another spelling of 馬屋's entry, is nf40; 馬屋 and うまや are untagged.
    assert _band(db_conn, "馬屋", "うまや") == UNTAGGED_BAND


def test_a_kana_spelling_takes_its_reading_s_tags_and_not_the_kanji_s(db_conn):
    # 言う is nf01; its reading ゆう is only ichi1 and spec1.
    assert _band(db_conn, "言う", "ゆう") == 1
    assert _band(db_conn, "いう", "ゆう") == COMMON_UNRANKED_BAND


def test_a_reading_restricted_to_another_spelling_doesn_t_match(db_conn):
    # じゃがいも (spec1) is the reading of じゃが芋 only; ジャガ芋 is read
    # ジャガいも (ichi1).
    assert _band(db_conn, "じゃが芋", "じゃがいも") == COMMON_UNRANKED_BAND
    assert _band(db_conn, "ジャガ芋", "じゃがいも") == UNTAGGED_BAND
    assert _band(db_conn, "ジャガ芋", "ジャガいも") == COMMON_UNRANKED_BAND


def test_a_word_keyed_by_its_entry_tries_the_alternate_spelling_for_it(db_conn):
    [band] = jmdict_bands(
        db_conn, [_word(word_key("無い言葉", "たい", 1406940), alt="たい")]
    )
    assert band == 37  # 他意


def test_bands_come_back_in_the_order_asked(db_conn):
    assert jmdict_bands(
        db_conn, [_word(word_key("煌めく", "きらめく")), _word(word_key("夢", "ゆめ"))]
    ) == [UNTAGGED_BAND, 2]


# Kanji


def test_a_word_s_kanji_rank_is_its_least_used_kanji_s():
    # 聞 is 319th, 呼 498th.
    assert rarest_kanji_ranks(["聞こえる", "呼ぶ"]) == [319, 498]


def test_a_kana_word_has_no_kanji_to_rank():
    assert rarest_kanji_ranks(["ずっと"]) == [0]


def test_a_kanji_kanjidic_doesn_t_rank_is_rarer_than_every_ranked_one():
    assert rarest_kanji_ranks(["儚い"]) == [UNRANKED_KANJI]


def test_the_repeat_mark_doesn_t_count():
    assert rarest_kanji_ranks(["時々"]) == rarest_kanji_ranks(["時"])


# Enrollment order


def test_enrollment_order(db_conn):
    yume = _word(word_key("夢", "ゆめ"), 1, 0)  # nf02, 夢 943rd
    yobu = _word(word_key("呼ぶ", "よぶ"), 1, 1)  # nf02, 呼 498th
    kirameku = _word(word_key("煌めく", "きらめく"), 5, 2)  # untagged
    kimi = _word(word_key("君", "きみ"), 1, 3)  # common, 君 947th
    zutto = _word(word_key("ずっと", "ずっと"), 1, 4)  # common, no kanji
    mou = _word(word_key("もう", "もう"), 2, 5)  # common, no kanji
    teru = _word(grammar_key("てる"), 1, 6)

    assert enrollment_order(
        db_conn, [yume, yobu, kirameku, kimi, zutto, mou, teru]
    ) == [
        # Grammar first, whatever its count.
        teru,
        # Band 0, kana before kanji; between kana words, the more sung first.
        mou,
        zutto,
        kimi,
        # nf02, the more used kanji first.
        yobu,
        yume,
        # Untagged, however often it's sung.
        kirameku,
    ]
