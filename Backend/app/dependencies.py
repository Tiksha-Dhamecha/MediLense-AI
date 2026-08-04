from uuid import UUID

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.user import User
from app.repositories.user import UserRepository
from app.utils.exceptions import UnauthorizedError
from app.utils.security import decode_access_token

bearer_scheme = HTTPBearer(auto_error=False)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    if credentials is None or not credentials.credentials:
        raise UnauthorizedError("Authentication required", code="AUTH_REQUIRED")

    try:
        payload = decode_access_token(credentials.credentials)
        user_id = payload.get("sub")
        if not user_id:
            raise UnauthorizedError()
        uid = UUID(str(user_id))
    except (ValueError, TypeError) as exc:
        raise UnauthorizedError("Invalid or expired token", code="INVALID_TOKEN") from exc

    user = UserRepository(db).get_by_id(uid)
    if not user or not user.is_active:
        raise UnauthorizedError("User not found or inactive", code="USER_INACTIVE")
    return user
