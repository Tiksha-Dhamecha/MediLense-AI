import logging

from sqlalchemy.orm import Session

from app.models.user import User
from app.repositories.user import UserRepository
from app.schemas.auth import Token
from app.schemas.user import UserCreate, UserPublic, UserUpdate
from app.utils.exceptions import ConflictError, UnauthorizedError, ValidationAppError
from app.utils.security import create_access_token, hash_password, verify_password

logger = logging.getLogger(__name__)


def _normalize_email(email: str) -> str:
    return email.strip().lower()


class AuthService:
    def __init__(self, db: Session):
        self.users = UserRepository(db)

    def register(self, payload: UserCreate) -> Token:
        email = _normalize_email(str(payload.email))
        if self.users.get_by_email(email):
            logger.info("auth.register rejected reason=email_exists email=%s", email)
            raise ConflictError("An account with this email already exists", code="EMAIL_EXISTS")

        if len(payload.password) < 8:
            logger.info("auth.register rejected reason=weak_password email=%s", email)
            raise ValidationAppError("Password must be at least 8 characters", code="WEAK_PASSWORD")

        user = self.users.create(
            email=email,
            full_name=payload.full_name.strip(),
            hashed_password=hash_password(payload.password),
        )
        logger.info("auth.register success user_id=%s email=%s", user.id, email)
        return self._token_for(user)

    def login(self, email: str, password: str) -> Token:
        normalized = _normalize_email(email)
        if not normalized or not password:
            logger.info("auth.login rejected reason=malformed_request")
            raise UnauthorizedError("Incorrect email or password", code="INVALID_CREDENTIALS")

        user = self.users.get_by_email(normalized)
        if not user:
            logger.info("auth.login rejected reason=user_not_found email=%s", normalized)
            raise UnauthorizedError("Incorrect email or password", code="INVALID_CREDENTIALS")

        if not verify_password(password, user.hashed_password):
            logger.info("auth.login rejected reason=invalid_password email=%s", normalized)
            raise UnauthorizedError("Incorrect email or password", code="INVALID_CREDENTIALS")

        if not user.is_active:
            logger.info("auth.login rejected reason=inactive_account email=%s", normalized)
            raise UnauthorizedError("Account is inactive", code="INACTIVE_ACCOUNT")

        logger.info("auth.login success user_id=%s email=%s", user.id, normalized)
        return self._token_for(user)

    def update_profile(self, user: User, payload: UserUpdate) -> User:
        updates: dict = {}
        if payload.full_name is not None:
            updates["full_name"] = payload.full_name.strip()
        if payload.email is not None:
            new_email = _normalize_email(str(payload.email))
            existing = self.users.get_by_email(new_email)
            if existing and existing.id != user.id:
                raise ConflictError("Email already in use", code="EMAIL_EXISTS")
            updates["email"] = new_email
        return self.users.update(user, **updates) if updates else user

    @staticmethod
    def to_public(user: User) -> UserPublic:
        return UserPublic(
            id=user.id,
            name=user.full_name,
            email=user.email,
            role=user.role,
        )

    def _token_for(self, user: User) -> Token:
        return Token(
            access_token=create_access_token(user.id),
            token_type="bearer",
            user=self.to_public(user),
        )
