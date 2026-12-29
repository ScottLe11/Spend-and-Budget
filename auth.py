from datetime import datetime, timedelta, timezone
import sqlite3
from fastapi import APIRouter, Depends, Response, HTTPException, Request, status
from pydantic import BaseModel, EmailStr, Field

from db import get_db
from security import (
    COOKIE_SECURE,
    COOKIE_SAMESITE,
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
    password: str = Field(min_length=5, max_length=128)

class UserResponse(BaseModel):
    id: int
    email: str


def _set_session_cookie(response: Response,raw_token: str )-> None:
    response.set_cookie(
        key=SESSION_COOKIE,
        value=raw_token,
        httponly=True,
        samesite=COOKIE_SAMESITE, 
        secure=COOKIE_SECURE,
        max_age=SESSION_TTL_DAYS * 86400,
        path="/",
    )

def _clear_session_cookie(response: Response) -> None:
    response.delete_cookie(
        key=SESSION_COOKIE,
        httponly=True,
        samesite=COOKIE_SAMESITE,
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
        VALUES(?, ?, ?)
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
        SELECT u.id, u.email, s.expires_on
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


   
@router.get("/me")
def me(current_user: dict = Depends(get_current_user)):
    return current_user


@router.post("/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
def register(
    payload: AuthCredentials,
    response: Response,
    db: sqlite3.Connection = Depends(get_db)
    ):
    
    email = normalize_email(payload.email)
    email_found = db.execute(
            """
            SELECT id
            FROM users
            WHERE email = ?
            """,
            (email,)
        ).fetchone()

    if email_found:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Email already registered"
        )

    password_hash = hash_password(payload.password)
    cursor = db.execute(
        """
        INSERT INTO users
        (email, password_hash)
        VALUES (?,?)
        """,
        (email, password_hash),
        )
    db.commit()
    user_id = cursor.lastrowid
    if user_id is None:
        row = db.execute(
            """
            SELECT id
            FROM users
            WHERE email = ?
            """,
            (email, )
        ).fetchone()
        user_id = row["id"] if row else None
    if user_id is None:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Failed to retrieve newly created user ID",
    )
    raw_token = _create_session(db, user_id)
    _set_session_cookie(response, raw_token)
    return {"id": user_id, "email": email}

@router.post("/login", response_model=UserResponse)
def login(
    payload: AuthCredentials,
    response: Response,
    db: sqlite3.Connection = Depends(get_db)
    ):
    email = normalize_email(payload.email)
    password = payload.password

    user = db.execute(
        """
        SELECT id, email, password_hash
        FROM users
        WHERE email = ?
        """,
        (email, )
    ).fetchone()

    if not user or not verify_password(password, user["password_hash"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrectly password / email"
        )

    raw_token = _create_session(db, user["id"])
    _set_session_cookie(response, raw_token)
    return {"id": user["id"], "email": user["email"]}

@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    request: Request,
    response: Response,
    db: sqlite3.Connection = Depends(get_db),
    ):
    raw_token = request.cookies.get(SESSION_COOKIE)
    if raw_token:
        cursor = db.execute(
            """
            DELETE FROM sessions
            WHERE token_hash = ?
            """,
            (hash_session_token(raw_token),)
        )
        db.commit()
    _clear_session_cookie(response)