"use client";

import { Offer } from "../lib/types";

type Props = {
  offer: Offer;
};

export function WhyBluff({ offer }: Props) {
  const savings = offer.originalPrice - offer.price;
  const savingsPct = Math.round((savings / offer.originalPrice) * 100);

  return (
    <div className="mx-2 mt-2 rounded-xl border border-red-900/40 bg-red-950/20 p-3">
      <div className="flex items-center gap-2 mb-2">
        <span className="rounded-full bg-red-700/30 px-2 py-0.5 text-[10px] font-semibold text-red-300 uppercase tracking-wide">
          ✦ Bluff Pick
        </span>
        <span className="text-xs text-zinc-400">{offer.appName} is your best match</span>
      </div>
      <div className="flex flex-wrap gap-3 text-xs text-zinc-300">
        {savings > 0 && (
          <span className="flex items-center gap-1">
            <span className="text-green-400">↓</span> Save ₹{savings.toFixed(0)} ({savingsPct}% off)
          </span>
        )}
        {offer.etaMinutes > 0 && (
          <span className="flex items-center gap-1">
            <span className="text-blue-400">⚡</span> {offer.etaMinutes} min delivery
          </span>
        )}
        <span className="flex items-center gap-1">
          <span className="text-yellow-400">★</span> {offer.rating.toFixed(1)} rating
        </span>
        {offer.reasons[0] && (
          <span className="flex items-center gap-1 text-zinc-400 italic">"{offer.reasons[0]}"</span>
        )}
      </div>
    </div>
  );
}
