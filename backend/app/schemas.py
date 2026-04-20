from typing import Literal

from pydantic import BaseModel, Field


class UserContext(BaseModel):
    prefersFastDelivery: bool = False
    priceSensitive: bool = True
    trustedBrands: list[str] = Field(default_factory=list)


class SearchRequest(BaseModel):
    query: str
    category: Literal["ecom", "qcom", "food", "travel", "ticket"] = "ecom"
    mode: Literal["text", "voice", "image"] = "text"
    userContext: UserContext = Field(default_factory=UserContext)


class Offer(BaseModel):
    id: str
    appName: str
    title: str
    category: Literal["ecom", "qcom", "food", "travel", "ticket"]
    providerType: str
    availability: str
    price: float
    originalPrice: float
    rating: float
    etaMinutes: int
    redirectUrl: str
    reasons: list[str]
    score: float


class SearchResponse(BaseModel):
    query: str
    bestApp: str
    offers: list[Offer]


class SignupRequest(BaseModel):
    name: str
    email: str
    contactNumber: str
    password: str


class LoginRequest(BaseModel):
    email: str
    password: str


class AuthUser(BaseModel):
    name: str
    email: str
    contactNumber: str
    linkedApps: list[str] = Field(default_factory=list)


class AuthResponse(BaseModel):
    message: str
    user: AuthUser
