import io
import zipfile
from unittest.mock import MagicMock

import pytest
from pypdf import PdfReader

from api.schemas.documents import (
    PdfMergeOptions,
    PdfRotateOptions,
    PdfSplitOptions,
    RotateAngle,
    SplitMode,
)
from api.services.documents.exceptions import InvalidPdfError, TooManyFilesError
from api.services.documents.pdf_merge import PdfMergeService
from api.services.documents.pdf_rotate import PdfRotateService
from api.services.documents.pdf_split import PdfSplitService
from tests.fixtures.pdfs.generate_pdfs import make_pdf


def _pages(data: bytes) -> int:
    return len(PdfReader(io.BytesIO(data)).pages)


# --- merge ---------------------------------------------------------------


async def test_merge_concatenates_pages() -> None:
    service = PdfMergeService(MagicMock(), MagicMock())
    out = await service._process([make_pdf(2), make_pdf(3)], PdfMergeOptions())
    assert _pages(out) == 5


def test_merge_requires_two_files() -> None:
    service = PdfMergeService(MagicMock(), MagicMock())
    with pytest.raises(TooManyFilesError):
        service._validate_specific([make_pdf(1)], PdfMergeOptions())


# --- split ---------------------------------------------------------------


async def test_split_every_page_zip() -> None:
    service = PdfSplitService(MagicMock(), MagicMock())
    out = await service._process([make_pdf(3)], PdfSplitOptions(mode=SplitMode.EVERY_PAGE))
    with zipfile.ZipFile(io.BytesIO(out)) as z:
        assert len(z.namelist()) == 3


async def test_split_every_n_pages() -> None:
    service = PdfSplitService(MagicMock(), MagicMock())
    out = await service._process(
        [make_pdf(5)], PdfSplitOptions(mode=SplitMode.EVERY_N_PAGES, chunk_size=2)
    )
    with zipfile.ZipFile(io.BytesIO(out)) as z:
        names = z.namelist()
    assert len(names) == 3  # 2+2+1


async def test_split_odd_even() -> None:
    service = PdfSplitService(MagicMock(), MagicMock())
    out = await service._process([make_pdf(4)], PdfSplitOptions(mode=SplitMode.ODD_EVEN))
    with zipfile.ZipFile(io.BytesIO(out)) as z:
        assert sorted(z.namelist()) == ["even.pdf", "odd.pdf"]


async def test_split_by_ranges() -> None:
    service = PdfSplitService(MagicMock(), MagicMock())
    out = await service._process(
        [make_pdf(10)], PdfSplitOptions(mode=SplitMode.BY_RANGES, ranges_text="1-3,5,7-10")
    )
    with zipfile.ZipFile(io.BytesIO(out)) as z:
        names = sorted(z.namelist())
    assert names == ["pages-1-3.pdf", "pages-5-5.pdf", "pages-7-10.pdf"]


async def test_split_range_out_of_bounds() -> None:
    service = PdfSplitService(MagicMock(), MagicMock())
    with pytest.raises(InvalidPdfError):
        await service._process(
            [make_pdf(3)], PdfSplitOptions(mode=SplitMode.BY_RANGES, ranges_text="1-99")
        )


def test_split_options_validation() -> None:
    with pytest.raises(ValueError, match="ranges_text"):
        PdfSplitOptions(mode=SplitMode.BY_RANGES)
    with pytest.raises(ValueError, match="chunk_size"):
        PdfSplitOptions(mode=SplitMode.EVERY_N_PAGES)


# --- rotate --------------------------------------------------------------


async def test_rotate_all_pages() -> None:
    service = PdfRotateService(MagicMock(), MagicMock())
    out = await service._process([make_pdf(2)], PdfRotateOptions(angle=RotateAngle.DEG_90))
    reader = PdfReader(io.BytesIO(out))
    assert all(p.rotation == 90 for p in reader.pages)


async def test_rotate_selected_pages_only() -> None:
    service = PdfRotateService(MagicMock(), MagicMock())
    out = await service._process(
        [make_pdf(3)], PdfRotateOptions(angle=RotateAngle.DEG_180, pages=[2])
    )
    reader = PdfReader(io.BytesIO(out))
    assert reader.pages[0].rotation == 0
    assert reader.pages[1].rotation == 180
    assert reader.pages[2].rotation == 0


def test_rotate_validates_page_indexes() -> None:
    service = PdfRotateService(MagicMock(), MagicMock())
    with pytest.raises(InvalidPdfError):
        service._validate_specific(
            [make_pdf(2)], PdfRotateOptions(angle=RotateAngle.DEG_90, pages=[5])
        )
