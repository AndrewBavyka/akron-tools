import pytest

from api.services.documents.pdf_utils import parse_page_ranges


def test_parses_mixed_ranges_and_singles() -> None:
    assert parse_page_ranges("1-3,5,7-10") == [(1, 3), (5, 5), (7, 10)]


def test_trims_whitespace() -> None:
    assert parse_page_ranges(" 1 - 3 , 5 ") == [(1, 3), (5, 5)]


def test_single_page() -> None:
    assert parse_page_ranges("4") == [(4, 4)]


@pytest.mark.parametrize("bad", ["a-b", "5-3", "0-2", "1-", "-3", "", "  ", "1,,2x"])
def test_invalid_inputs_raise(bad: str) -> None:
    with pytest.raises(ValueError):
        parse_page_ranges(bad)
