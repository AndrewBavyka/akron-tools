import dataclasses

from api.services.documents.limits import DEFAULT_LIMITS, PdfLimits


def test_default_limits_values() -> None:
    assert DEFAULT_LIMITS.max_file_size_mb == 100
    assert DEFAULT_LIMITS.max_pages_per_file == 1000
    assert DEFAULT_LIMITS.max_files_per_job == 20
    assert DEFAULT_LIMITS.max_total_size_mb == 500
    assert DEFAULT_LIMITS.job_timeout_seconds == 300


def test_limits_are_frozen() -> None:
    limits = PdfLimits()
    with __import__("pytest").raises(dataclasses.FrozenInstanceError):
        limits.max_file_size_mb = 1  # type: ignore[misc]


def test_tool_can_override() -> None:
    limits = PdfLimits(max_files_per_job=2, max_file_size_mb=10)
    assert limits.max_files_per_job == 2
    assert limits.max_file_size_mb == 10
    # Остальное — дефолты.
    assert limits.max_pages_per_file == 1000
