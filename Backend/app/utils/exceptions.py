from fastapi import HTTPException, status


class AppError(HTTPException):
    def __init__(self, status_code: int, detail: str, code: str | None = None):
        super().__init__(
            status_code=status_code,
            detail={"message": detail, "code": code} if code else detail,
        )


class NotFoundError(AppError):
    def __init__(self, detail: str = "Resource not found", code: str = "NOT_FOUND"):
        super().__init__(status.HTTP_404_NOT_FOUND, detail, code)


class UnauthorizedError(AppError):
    def __init__(self, detail: str = "Could not validate credentials", code: str = "UNAUTHORIZED"):
        super().__init__(status.HTTP_401_UNAUTHORIZED, detail, code)


class ForbiddenError(AppError):
    def __init__(self, detail: str = "Not enough permissions", code: str = "FORBIDDEN"):
        super().__init__(status.HTTP_403_FORBIDDEN, detail, code)


class ConflictError(AppError):
    def __init__(self, detail: str = "Resource already exists", code: str = "CONFLICT"):
        super().__init__(status.HTTP_409_CONFLICT, detail, code)


class ValidationAppError(AppError):
    def __init__(self, detail: str = "Validation failed", code: str = "VALIDATION_ERROR"):
        super().__init__(status.HTTP_422_UNPROCESSABLE_ENTITY, detail, code)


class BadRequestError(AppError):
    def __init__(self, detail: str = "Bad request", code: str = "BAD_REQUEST"):
        super().__init__(status.HTTP_400_BAD_REQUEST, detail, code)
