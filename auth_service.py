import hashlib
import secrets
import string

from datetime import datetime, timedelta, timezone

from jose import jwt, JWTError
from pwdlib import PasswordHash
from sqlalchemy.orm import Session

from fastapi import HTTPException, status

from config import (
    SECRET_KEY,
    ACCESS_TOKEN_EXPIRE_MINUTES,
    REFRESH_TOKEN_EXPIRE_DAYS, ALGORITHM
)

from models import User, RefreshToken




password_hash = PasswordHash.recommended()


def hash_password(password: str) -> str:
    return password_hash.hash(password)


def verify_password(password: str, hashed: str) -> bool:
    return password_hash.verify(password, hashed)


def validate_password(password: str):
    allowed = all(
        char.isascii() and (
            char.isalnum() or char in string.punctuation
        )
        for char in password
    )

    if len(password) < 8 or not allowed:
        raise HTTPException(
            status_code=400,
            detail=(
                "Password must contain at least 8 characters "
                "and use only ASCII letters, digits and special characters"
            )
        )


def hash_token(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def create_tokens(user_id: int, db: Session) -> dict:
    now = datetime.now(timezone.utc)

    access_payload = {
        "sub": str(user_id),
        "type": "access",
        "exp": now + timedelta(
            minutes=ACCESS_TOKEN_EXPIRE_MINUTES
        )
    }

    access_token = jwt.encode(
        access_payload,
        SECRET_KEY,
        algorithm=ALGORITHM
    )

    refresh_payload = {
        "sub": str(user_id),
        "type": "refresh",
        "jti": secrets.token_urlsafe(32),
        "exp": now + timedelta(
            days=REFRESH_TOKEN_EXPIRE_DAYS
        )
    }

    refresh_token = jwt.encode(
        refresh_payload,
        SECRET_KEY,
        algorithm=ALGORITHM
    )

    token_record = RefreshToken(
        user_id=user_id,
        token_hash=hash_token(refresh_token),
        expires_at=now + timedelta(
            days=REFRESH_TOKEN_EXPIRE_DAYS
        )
    )

    db.add(token_record)
    db.commit()

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer"
    }


def decode_token(token: str, expected_type: str) -> dict:
    try:
        payload = jwt.decode(
            token,
            SECRET_KEY,
            algorithms=[ALGORITHM]
        )

        if payload.get("type") != expected_type:
            raise JWTError("Invalid token type")

        return payload

    except JWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired token",
            headers={"WWW-Authenticate": "Bearer"}
        )


def get_user_from_access_token(token: str, db: Session) -> User:
    payload = decode_token(token, "access")

    try:
        user_id = int(payload["sub"])
    except (KeyError, ValueError, TypeError):
        raise HTTPException(
            status_code=401,
            detail="Invalid token"
        )

    user = db.query(User).filter(User.id == user_id).first()

    if user is None:
        raise HTTPException(
            status_code=401,
            detail="User not found"
        )

    return user


def refresh_tokens(old_token: str, db: Session) -> dict:
    payload = decode_token(old_token, "refresh")

    try:
        user_id = int(payload["sub"])
    except (KeyError, ValueError, TypeError):
        raise HTTPException(status_code=401, detail="Invalid token")

    old_hash = hash_token(old_token)

    record = db.query(RefreshToken).filter(
        RefreshToken.token_hash == old_hash,
        RefreshToken.user_id == user_id
    ).first()

    now = datetime.now(timezone.utc)

    if (
        record is None
        or record.revoked_at is not None
        or record.expires_at <= now
    ):
        raise HTTPException(
            status_code=401,
            detail="Refresh token is invalid or revoked"
        )

    user = db.query(User).filter(User.id == user_id).first()

    if user is None:
        raise HTTPException(status_code=401, detail="User not found")

    record.revoked_at = now

    return create_tokens(user.id, db)


def revoke_refresh_token(token: str, user_id: int, db: Session):
    token_hash = hash_token(token)

    record = db.query(RefreshToken).filter(
        RefreshToken.token_hash == token_hash,
        RefreshToken.user_id == user_id
    ).first()

    if record is None or record.revoked_at is not None:
        raise HTTPException(
            status_code=401,
            detail="Refresh token is invalid"
        )

    record.revoked_at = datetime.now(timezone.utc)
    db.commit()