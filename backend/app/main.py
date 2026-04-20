from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.schemas import AuthResponse, LoginRequest, SearchRequest, SearchResponse, SignupRequest
from app.services.auth_store import login_user, signup_user
from app.services.recommendation import rank_offers

app = FastAPI(
    title="Bluff API",
    version="0.1.0",
    description="AI-first comparison API demo for Bluff",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/search", response_model=SearchResponse)
def search(payload: SearchRequest) -> SearchResponse:
    offers = rank_offers(payload)
    return SearchResponse(query=payload.query, bestApp=offers[0].appName, offers=offers)


@app.post("/auth/signup", response_model=AuthResponse)
def signup(payload: SignupRequest) -> AuthResponse:
    return signup_user(payload)


@app.post("/auth/login", response_model=AuthResponse)
def login(payload: LoginRequest) -> AuthResponse:
    return login_user(payload)
