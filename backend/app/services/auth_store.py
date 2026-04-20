import hashlib
import json
from pathlib import Path

from fastapi import HTTPException

from app.schemas import AuthResponse, AuthUser, LoginRequest, SignupRequest

DATA_FILE = Path(__file__).resolve().parent.parent / "data" / "users.json"


def _load_users() -> list[dict]:
    if not DATA_FILE.exists():
        DATA_FILE.write_text("[]", encoding="utf-8")
    return json.loads(DATA_FILE.read_text(encoding="utf-8"))


def _save_users(users: list[dict]) -> None:
    DATA_FILE.write_text(json.dumps(users, indent=2), encoding="utf-8")


def _hash_password(password: str) -> str:
    return hashlib.sha256(password.encode("utf-8")).hexdigest()


def signup_user(payload: SignupRequest) -> AuthResponse:
    users = _load_users()
    if any(user["email"].lower() == payload.email.lower() for user in users):
        raise HTTPException(status_code=400, detail="User already exists")

    user = {
        "name": payload.name,
        "email": payload.email,
        "contactNumber": payload.contactNumber,
        "passwordHash": _hash_password(payload.password),
        "linkedApps": []
    }
    users.append(user)
    _save_users(users)

    return AuthResponse(
        message="Profile created",
        user=AuthUser(
            name=user["name"],
            email=user["email"],
            contactNumber=user["contactNumber"],
            linkedApps=user["linkedApps"]
        )
    )


def login_user(payload: LoginRequest) -> AuthResponse:
    users = _load_users()
    password_hash = _hash_password(payload.password)
    match = next((user for user in users if user["email"].lower() == payload.email.lower() and user["passwordHash"] == password_hash), None)
    if not match:
        raise HTTPException(status_code=401, detail="Invalid credentials")

    return AuthResponse(
        message="Logged in",
        user=AuthUser(
            name=match["name"],
            email=match["email"],
            contactNumber=match["contactNumber"],
            linkedApps=match.get("linkedApps", [])
        )
    )
