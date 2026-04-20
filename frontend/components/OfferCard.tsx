import { Offer } from "../lib/types";

type Props = {
  offer: Offer;
  topPick?: boolean;
};

export function OfferCard({ offer, topPick }: Props) {
  const discount = Math.round(((offer.originalPrice - offer.price) / offer.originalPrice) * 100);

  return (
    <article className={`card p-4 ${topPick ? "border-red-600/70" : ""}`}>
      <div className="mb-3 flex items-start justify-between">
        <div>
          <p className="text-sm text-zinc-400">{offer.appName}</p>
          <h3 className="text-lg font-semibold">{offer.title}</h3>
          <p className="text-xs text-zinc-400">{offer.providerType} • {offer.availability}</p>
        </div>
        {topPick && <span className="rounded-full bg-red-700/30 px-3 py-1 text-xs font-semibold text-red-200">Best Match</span>}
      </div>
      <div className="grid grid-cols-2 gap-2 text-sm text-zinc-300">
        <p>Price: ₹{offer.price.toFixed(0)}</p>
        <p>Rating: {offer.rating.toFixed(1)}/5</p>
        <p>ETA: {offer.etaMinutes} min</p>
        <p>Score: {(offer.score * 100).toFixed(0)}</p>
      </div>
      <p className="mt-2 text-xs text-red-300">{discount}% lower than listed benchmark</p>
      <ul className="mt-3 space-y-1 text-sm text-zinc-300">
        {offer.reasons.map((reason) => (
          <li key={reason}>• {reason}</li>
        ))}
      </ul>
      <a
        href={offer.redirectUrl}
        target="_blank"
        rel="noreferrer"
        className="mt-4 inline-flex rounded-lg bg-red-700 px-3 py-2 text-sm font-medium text-white transition hover:bg-red-600"
      >
        One-click redirect
      </a>
    </article>
  );
}
