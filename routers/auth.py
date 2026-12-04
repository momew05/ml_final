from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy.exc import IntegrityError

from db import get_db
from models import User
from schemas import (
    UserCreate,
    TokenResponse,
    RefreshRequest,
    LogoutRequest,
    LoginRequest
)

from auth_service import *


router = APIRouter(
    prefix="/auth",
    tags=["Authentication"]
)


@router.post("/signup", response_model=TokenResponse, status_code=201)
def signup(data: UserCreate, db: Session = Depends(get_db)):
    validate_password(data.password)

    existing = db.query(User).filter(
        (User.username == data.username) |
        (User.email == str(data.email))
    ).first()

    if existing:
        raise HTTPException(
            status_code=409,
            detail="Username or email already exists"
        )

    user = User(
        username=data.username,
        email=str(data.email),
        password_hash=hash_password(data.password)
    )

    db.add(user)

    try:
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Username or email already exists"
        )

    return create_tokens(user.id, db)


@router.post("/login", response_model=TokenResponse)
def login(data: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(
        User.email == str(data.email)
    ).first()

    if (
        user is None
        or not verify_password(data.password, user.password_hash)
    ):
        raise HTTPException(
            status_code=401,
            detail="Incorrect email or password"
        )

    return create_tokens(user.id, db)


@router.post("/refresh", response_model=TokenResponse)
def refresh(data: RefreshRequest, db: Session = Depends(get_db)):
    return refresh_tokens(data.refresh_token, db)


@router.post("/logout")
def logout(
    data: LogoutRequest,
    db: Session = Depends(get_db)
):
    from auth_service import decode_token

    payload = decode_token(data.refresh_token, "refresh")

    try:
        user_id = int(payload["sub"])
    except (KeyError, ValueError, TypeError):
        raise HTTPException(status_code=401, detail="Invalid token")

    revoke_refresh_token(data.refresh_token, user_id, db)

    return {"message": "Successfully logged out"}