import { AuthResponse, LoginPayload, SearchRequest, SearchResponse, SignupPayload } from "./types";

const API_BASE = process.env.NEXT_PUBLIC_API_BASE_URL;

function buildEndpoint(path: string, fallbackPath: string) {
  return API_BASE ? `${API_BASE.replace(/\/$/, "")}${path}` : fallbackPath;
}

export async function searchBluff(payload: SearchRequest): Promise<SearchResponse> {
  const endpoint = buildEndpoint("/search", "/api/mock/search");

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    throw new Error("Search failed");
  }

  return response.json();
}

export async function signupUser(payload: SignupPayload): Promise<AuthResponse> {
  const response = await fetch(buildEndpoint("/auth/signup", "/api/mock/auth/signup"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Signup failed" }));
    throw new Error(error.detail ?? "Signup failed");
  }

  return response.json();
}

export async function loginUser(payload: LoginPayload): Promise<AuthResponse> {
  const response = await fetch(buildEndpoint("/auth/login", "/api/mock/auth/login"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: "Login failed" }));
    throw new Error(error.detail ?? "Login failed");
  }

  return response.json();
}
