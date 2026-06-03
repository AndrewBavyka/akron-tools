from ..exceptions import DomainError


class StorageError(DomainError):
    code = "STORAGE_ERROR"
    status_code = 502


class ObjectNotFoundError(StorageError):
    code = "OBJECT_NOT_FOUND"
    status_code = 404
