from datetime import datetime, timedelta, timezone
import sqlite3
from fastapi import APIRouter, Depends, Response, HTTPException, Request, status
from pydantic import BaseModel, EmailStr, Field

from db import get_db
from security import (
    COOKIE_SECURE,
    SESSION_COOKIE,
    SESSION_TTL_DAYS,
    generate_session_token,
    hash_password,
    hash_session_token,
    normalize_email,
    verify_password
)

router = APIRouter(prefix="/auth", tags=["auth"])

class AuthCredentials(BaseModel):
    email:EmailStr
    password: str = Field(min_length=8, max_length=128)

class UserResponse(BaseModel):
    id: int
    email: str


def _set_session_cookie(response: Response,raw_token: str )-> None:
    response.set_cookie(
        key=SESSION_COOKIE,
        value=raw_token,
        httponly=True,
        samesite="lax",  
        secure=COOKIE_SECURE,
        max_age=SESSION_TTL_DAYS * 86400,
        path="/",
    )

def _clear_session_cookie(response: Response) -> None:
    response.delete_cookie(
        key=SESSION_COOKIE,
        httponly=True,
        samesite="lax",
        secure=COOKIE_SECURE,
        path="/",
    )

def _create_session(conn: sqlite3.Connection, user_id: int) -> str:
    raw_token = generate_session_token()
    token_hash = hash_session_token(raw_token)
    expires_on = (
        datetime.now(timezone.utc) + timedelta(days=SESSION_TTL_DAYS)
    ).isoformat()

    conn.execute(
        """
        INSERT INTO sessions
        (user_id, token_hash, expires_on)
        """,

        (user_id, token_hash, expires_on),
    )

    conn.commit()
    return raw_token

def get_current_user(
    request: Request,
    db: sqlite3.Connection = Depends(get_db),    
) -> dict:
    raw_token = request.cookies.get(SESSION_COOKIE)
    if not raw_token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail= "Not Authenticated"
        )

    token_hash = hash_session_token(raw_token)
    row = db.execute(
        """
        SELECT u.id, 
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ?

        """,
        (token_hash, )
    ).fetchone()


    # can't find the session in the db
    if not row:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail= "Invalid Session"
        )

    expires_on = datetime.fromisoformat(row["expires_on"])
    if expires_on.tzinfo is None:
        expires_on = expires_on.replace(tzinfo=timezone.utc)

    if expires_on <= datetime.now(timezone.utc):
        db.execute(
            """
            DELETE FROM sessions WHERE token_hash = ?

            """,
            (token_hash, )
        )
        db.commit()
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail = "Session expired",
        )
    return {"id": row["id"], "email": row["email"]}


   
