import hashlib
import hmac
import os
import secrets
from datetime import datetime, timedelta, timezone
import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session
from .db import get_db
from .models import User

SECRET = os.getenv("JWT_SECRET", "")
if len(SECRET) < 32:
    raise RuntimeError("JWT_SECRET must contain at least 32 characters")
JWT_ISSUER = "xora"
oauth = HTTPBearer(auto_error=False)

def hash_password(password):
    salt = secrets.token_hex(16)
    key = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=16384, r=8, p=1)
    return salt + ":" + key.hex()

def verify_password(password, hashed):
    try:
        salt, expected = hashed.split(":")
        key = hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=16384, r=8, p=1)
        return hmac.compare_digest(key.hex(), expected)
    except (ValueError, TypeError):
        return False

def token_for(user):
    now = datetime.now(timezone.utc)
    return jwt.encode({"sub": str(user.id), "iat": now, "exp": now + timedelta(hours=8),
                       "iss": JWT_ISSUER}, SECRET, algorithm="HS256")

def current_user(credentials: HTTPAuthorizationCredentials | None = Depends(oauth), db: Session = Depends(get_db)):
    error = HTTPException(401, "Invalid or expired session", headers={"WWW-Authenticate": "Bearer"})
    if not credentials:
        raise error
    try:
        claims = jwt.decode(credentials.credentials, SECRET, algorithms=["HS256"], issuer=JWT_ISSUER, options={"require": ["exp", "iat", "sub"]})
        user = db.get(User, int(claims["sub"]))
        if not user:
            raise error
        return user
    except (jwt.PyJWTError, ValueError):
        raise error
