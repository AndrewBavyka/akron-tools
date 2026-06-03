"""Типизированные доменные исключения. Маппятся в JSON-ответ в main.py."""


class DomainError(Exception):
    """Базовая ошибка домена."""

    code: str = "DOMAIN_ERROR"
    status_code: int = 400

    def __init__(self, message: str | None = None) -> None:
        super().__init__(message or self.code)


class FileTooLargeError(DomainError):
    code = "FILE_TOO_LARGE"
    status_code = 413


class JobNotFoundError(DomainError):
    code = "JOB_NOT_FOUND"
    status_code = 404
