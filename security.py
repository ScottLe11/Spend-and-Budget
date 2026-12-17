import os
import secrets
import hashlib
from pwdlib import PasswordHash

password_hasher = PasswordHash.recommended()

SESSION_COOKIE = "sb_session"
SESSION_SECRET = os.getenv("SESSION_SECRET", "prod")
COOKIE_SECURE = os.getenv("COOKIE_SECURE", "false").lower() == "true"
SESSION_TTL_DAYS = int(os.getenv("SESSION_TTL_DAYS", "7"))



#define normalize of password hashes
def normalize_email(email):
    return email.strip().lower()
    

def hash_password(plain_pass):
    return password_hasher.hash(plain_pass)
    

def verify_password(plain_pass, stored_hash):
    return password_hasher.verify(plain_pass, stored_hash)

def generate_session_token():
    return secrets.token_urlsafe(32)
    
def hash_session_token(raw_token):
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()

