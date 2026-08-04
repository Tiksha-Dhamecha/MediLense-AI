from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.dependencies import get_current_user
from app.models.user import User
from app.schemas.auth import LoginRequest, Token
from app.schemas.user import UserCreate, UserPublic, UserUpdate
from app.services.auth_service import AuthService

router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post(
    "/register",
    response_model=Token,
    status_code=status.HTTP_201_CREATED,
    summary="Register a new patient account",
)
def register(payload: UserCreate, db: Session = Depends(get_db)) -> Token:
    return AuthService(db).register(payload)


@router.post(
    "/login",
    response_model=Token,
    summary="Login and receive a JWT access token",
)
def login(payload: LoginRequest, db: Session = Depends(get_db)) -> Token:
    return AuthService(db).login(payload.email, payload.password)


@router.get(
    "/me",
    response_model=UserPublic,
    summary="Get the current authenticated user profile",
)
def me(current_user: User = Depends(get_current_user)) -> UserPublic:
    return AuthService.to_public(current_user)


@router.patch(
    "/me",
    response_model=UserPublic,
    summary="Update the current user profile",
)
def update_me(
    payload: UserUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> UserPublic:
    user = AuthService(db).update_profile(current_user, payload)
    return AuthService.to_public(user)
