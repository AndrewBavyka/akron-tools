from dataclasses import dataclass


@dataclass(frozen=True)
class PdfLimits:
    """Лимиты PDF-операций. Централизованы; инструмент может переопределить под себя.

    Разумные значения без «запаса» — поднимем, если будут жалобы.
    """

    max_file_size_mb: int = 100
    max_pages_per_file: int = 1000
    max_files_per_job: int = 20
    max_total_size_mb: int = 500  # для merge
    job_timeout_seconds: int = 300


DEFAULT_LIMITS = PdfLimits()
