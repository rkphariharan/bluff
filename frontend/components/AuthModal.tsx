"use client";

import { useEffect, useState } from "react";
import { loginUser, signupUser } from "../lib/api";
import { AuthUser } from "../lib/types";

type Props = {
  open: boolean;
  onClose: () => void;
  onSuccess: (user: AuthUser) => void;
  defaultMode?: "login" | "signup";
};

export function AuthModal({ open, onClose, onSuccess, defaultMode = "signup" }: Props) {
  const [mode, setMode] = useState<"login" | "signup">(defaultMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setMode(defaultMode);
      setError(null);
      setPassword("");
    }
  }, [open, defaultMode]);

  if (!open) {
    return null;
  }

  async function handleSubmit() {
    setLoading(true);
    setError(null);

    try {
      const response =
        mode === "signup"
          ? await signupUser({ name, email, contactNumber, password })
          : await loginUser({ email, password });

      onSuccess(response.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 px-4">
      <div className="w-full max-w-md rounded-2xl border border-zinc-800 bg-zinc-950 p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold text-white">{mode === "signup" ? "Create profile" : "Login"}</h2>
          <button onClick={onClose} className="text-zinc-400 hover:text-white">✕</button>
        </div>

        <div className="mb-4 flex gap-2">
          <button
            onClick={() => setMode("signup")}
            className={`rounded-full px-3 py-1 text-sm ${mode === "signup" ? "bg-red-700 text-white" : "border border-zinc-700 text-zinc-300"}`}
          >
            Sign up
          </button>
          <button
            onClick={() => setMode("login")}
            className={`rounded-full px-3 py-1 text-sm ${mode === "login" ? "bg-red-700 text-white" : "border border-zinc-700 text-zinc-300"}`}
          >
            Login
          </button>
        </div>

        <div className="space-y-3">
          {mode === "signup" && (
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" className="w-full rounded-xl border border-zinc-800 bg-black px-4 py-3 text-white outline-none" />
          )}
          <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email ID" className="w-full rounded-xl border border-zinc-800 bg-black px-4 py-3 text-white outline-none" />
          {mode === "signup" && (
            <input value={contactNumber} onChange={(e) => setContactNumber(e.target.value)} placeholder="Contact number" className="w-full rounded-xl border border-zinc-800 bg-black px-4 py-3 text-white outline-none" />
          )}
          <input value={password} onChange={(e) => setPassword(e.target.value)} type="password" placeholder="Password" className="w-full rounded-xl border border-zinc-800 bg-black px-4 py-3 text-white outline-none" />
        </div>

        {error && <p className="mt-3 text-sm text-red-300">{error}</p>}

        <button onClick={handleSubmit} disabled={loading} className="mt-5 w-full rounded-xl bg-red-700 px-4 py-3 font-medium text-white hover:bg-red-600 disabled:bg-zinc-700">
          {loading ? "Please wait..." : mode === "signup" ? "Create profile" : "Login"}
        </button>
      </div>
    </div>
  );
}
