from fastapi import Depends
from sqlalchemy.orm import Session

from db import get_db
from auth_service import get_user_from_access_token


from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from fastapi import Depends

bearer_scheme = HTTPBearer()

def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(bearer_scheme),
    db: Session = Depends(get_db)
):
    token = credentials.credentials
    return get_user_from_access_token(token, db)