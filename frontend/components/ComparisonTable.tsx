import { Offer } from "../lib/types";

type Props = {
  offers: Offer[];
  onAddToCart: (offer: Offer) => void;
};

export function ComparisonTable({ offers, onAddToCart }: Props) {
  if (!offers.length) {
    return null;
  }

  return (
    <div className="card overflow-x-auto p-3">
      <table className="w-full min-w-[760px] text-left text-sm">
        <thead className="text-zinc-400">
          <tr>
            <th className="px-3 py-2">Provider</th>
            <th className="px-3 py-2">Price</th>
            <th className="px-3 py-2">Rating</th>
            <th className="px-3 py-2">Time</th>
            <th className="px-3 py-2">Redirect</th>
            <th className="px-3 py-2">Cart</th>
          </tr>
        </thead>
        <tbody>
          {offers.map((offer) => (
            <tr key={offer.id} className="border-t border-zinc-800 text-zinc-200">
              <td className="px-3 py-2">{offer.appName}</td>
              <td className="px-3 py-2">₹{offer.price.toFixed(0)}</td>
              <td className="px-3 py-2">{offer.rating.toFixed(1)}</td>
              <td className="px-3 py-2">{offer.etaMinutes > 0 ? `${offer.etaMinutes} min` : offer.availability}</td>
              <td className="px-3 py-2">
                <a href={offer.redirectUrl} target="_blank" rel="noreferrer" className="text-red-300 hover:text-red-200">
                  Open
                </a>
              </td>
              <td className="px-3 py-2">
                <button onClick={() => onAddToCart(offer)} className="rounded-lg border border-zinc-700 px-3 py-1 text-xs text-zinc-200 hover:border-red-500 hover:text-white">
                  Add
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
