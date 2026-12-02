import pytest

from tests.support import create_tokenized_document

CASES = [
    "I don't know what you're doing\nCan't stop, won't stop",
    "Oh, oh, oh!\n\n(Yeah, yeah)\nLa-la-la",
    'Verse 1:\n"Hello," she said — it\'s 3 a.m.\n\n[Chorus]\nGo!',
    "I'm gonna be (500 miles)\nAnd I would walk 500 more",
    "ooh\nooh\nooh",
    "Rock 'n' roll ain't noise pollution",
    "It’s a curly apostrophe… and “quotes”",
    "A",
    "!!!",
]


@pytest.mark.parametrize("text", CASES)
def test_english_only(text):
    create_tokenized_document(text)
