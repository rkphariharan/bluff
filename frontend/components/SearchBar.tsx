"use client";

import { Category, InputMode } from "../lib/types";

type Props = {
  query: string;
  setQuery: (value: string) => void;
  category: Category;
  setCategory: (value: Category) => void;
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
  return (
    <div className="card p-4 md:p-5">
      <div className="flex flex-col gap-3">
        {mode === "text" && (
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="w-full rounded-xl border border-zinc-800 bg-black px-4 py-3 outline-none ring-red-500/60 transition focus:ring"
            placeholder="Search"
          />
        )}

        {mode === "voice" && (
          <div className="flex flex-col gap-2 rounded-xl border border-zinc-800 bg-black p-3">
            <p className="text-sm text-zinc-300">Tap and speak.</p>
            <button
              onClick={onVoiceCapture}
              className="w-fit rounded-lg bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-600"
            >
              Talk now
            </button>
            <p className="text-sm text-zinc-400">{query || "Waiting for voice input..."}</p>
          </div>
        )}

        {mode === "image" && (
          <div className="flex flex-col gap-2 rounded-xl border border-zinc-800 bg-black p-3">
            <p className="text-sm text-zinc-300">Upload image.</p>
            <input
              type="file"
              accept="image/*"
              onChange={(event) => onImageUpload(event.target.files?.[0] ?? null)}
              className="block w-full text-sm text-zinc-300 file:mr-4 file:rounded-lg file:border-0 file:bg-red-700 file:px-3 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-red-600"
            />
            <p className="text-sm text-zinc-400">{imageFileName ? `Uploaded: ${imageFileName}` : "No image uploaded"}</p>
          </div>
        )}

        <button
          onClick={onSubmit}
          disabled={loading || !query.trim()}
          className="rounded-xl bg-red-700 px-5 py-3 font-medium text-white transition hover:bg-red-600 disabled:cursor-not-allowed disabled:bg-zinc-700"
        >
          {loading ? "Comparing..." : "Compare Now"}
        </button>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {modes.map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            className={`rounded-full border px-3 py-1 text-sm capitalize ${
              mode === m
                ? "border-red-500 bg-red-600/20 text-red-200"
                : "border-zinc-700 text-zinc-300 hover:border-zinc-500"
            }`}
          >
            {m} input
          </button>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {categories.map((item) => (
          <button
            key={item}
            onClick={() => setCategory(item)}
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
