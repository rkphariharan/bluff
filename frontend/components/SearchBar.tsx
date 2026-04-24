"use client";

import { useRef } from "react";
import { Category, InputMode } from "../lib/types";

type Props = {
  query: string;
  setQuery: (value: string) => void;
  category: Category | null;
  setCategory: (value: Category | null) => void;
  mode: InputMode;
  setMode: (value: InputMode) => void;
  imageFileName: string | null;
  onImageUpload: (file: File | null) => void;
  onVoiceCapture: () => void;
  onSubmit: () => void;
  loading: boolean;
};

const categories: Category[] = ["ecom", "qcom", "food", "travel", "ticket"];
const modes: InputMode[] = ["text", "voice", "image"];

export function SearchBar({
  query,
  setQuery,
  category,
  setCategory,
  mode,
  setMode,
  imageFileName,
  onImageUpload,
  onVoiceCapture,
  onSubmit,
  loading
}: Props) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="card p-4 md:p-5">
      <div className="mb-4 text-center">
        <p className="text-lg font-bold text-white leading-tight">One Search. Best Deals.</p>
        <p className="text-sm text-zinc-400">Compare across apps instantly.</p>
      </div>
      <div className="flex flex-col gap-3">
        <div className="relative">
          <input
            value={query}
            onChange={(event) => {
              setMode("text");
              setQuery(event.target.value);
            }}
            className="w-full rounded-xl border border-zinc-800 bg-black px-4 py-3 pr-28 outline-none ring-red-500/60 transition focus:ring"
            placeholder="Search"
          />

          <div className="absolute inset-y-0 right-2 flex items-center gap-2">
            <button
              onClick={() => {
                setMode("voice");
                onVoiceCapture();
              }}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-700 text-zinc-200 hover:border-red-500 hover:text-white"
              aria-label="Voice input"
              title="Voice input"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 1 0 6 0V6a3 3 0 0 0-3-3z" />
                <path d="M19 11a7 7 0 0 1-14 0" />
                <path d="M12 18v3" />
              </svg>
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-700 text-zinc-200 hover:border-red-500 hover:text-white"
              aria-label="Upload image"
              title="Upload image"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="5" width="18" height="14" rx="2" ry="2" />
                <circle cx="8.5" cy="10" r="1.5" />
                <path d="M21 15l-5-5L5 21" />
              </svg>
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(event) => {
              setMode("image");
              onImageUpload(event.target.files?.[0] ?? null);
            }}
          />
        </div>

        {imageFileName && <p className="text-xs text-zinc-400">Uploaded: {imageFileName}</p>}

        <button
          onClick={onSubmit}
          disabled={loading || !query.trim()}
          className="inline-flex items-center justify-center rounded-xl bg-red-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-red-600 disabled:cursor-not-allowed disabled:bg-red-700 disabled:text-white"
          aria-label="Run search"
          title="Run search"
        >
          {loading ? "..." : "Bluff it"}
        </button>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {categories.map((item) => (
          <button
            key={item}
            onClick={() => setCategory(category === item ? null : item)}
            className={`rounded-full border px-3 py-1 text-sm capitalize ${
              category === item
                ? "border-red-500 bg-red-600/20 text-red-100"
                : "border-zinc-700 text-zinc-300 hover:border-zinc-500"
            }`}
          >
            {item}
          </button>
        ))}
      </div>
    </div>
  );
}
