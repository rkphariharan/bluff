import { Offer, Category } from "../lib/types";

type ExtendedOffer = Offer & {
  providerNumber?: number;
  pickupTime?: string;
  dropTime?: string;
  transportMode?: "car" | "auto" | "bike";
  deliveryTime?: string;
};

type Props = {
  offers: ExtendedOffer[];
  category: Category;
  onAddToCart: (offer: Offer) => void;
  onSelectProvider: (offer: Offer) => void;
  selectedProviderId?: string;
  isLoggedIn?: boolean;
};

export function ComparisonTable({ offers, category, onAddToCart, onSelectProvider, selectedProviderId, isLoggedIn }: Props) {
  if (!offers.length) {
    return null;
  }

  const getColumns = () => {
    if (category === "travel") return ["provider", "app", "price", "savings", "rating", "pickup", "drop"];
    if (category === "ticket") return ["provider", "app", "price", "savings", "rating"];
    if (category === "food") return ["provider", "app", "price", "savings", "rating", "delivery"];
    return ["provider", "app", "price", "savings", "rating"];
  };

  const columns = getColumns();

  const getDisplayValue = (col: string, offer: ExtendedOffer, index: number) => {
    switch (col) {
      case "provider": return `${offer.providerNumber || index + 1}`;
      case "app": return offer.appName;
      case "price": return `₹${offer.price.toFixed(0)}`;
      case "savings": {
        const pct = Math.round(((offer.originalPrice - offer.price) / offer.originalPrice) * 100);
        return pct > 0 ? `${pct}% off` : "—";
      }
      case "rating": return `★ ${offer.rating.toFixed(1)}`;
      case "pickup": return offer.pickupTime || "—";
      case "drop": return offer.dropTime || "—";
      case "delivery": return offer.deliveryTime || "—";
      default: return "—";
    }
  };

  const getColumnHeader = (col: string) => {
    const headers: Record<string, string> = {
      provider: "#", app: "App", price: "Price", savings: "Savings",
      rating: "Rating", pickup: "Pickup", drop: "Drop", delivery: "Delivery",
    };
    return headers[col] ?? col;
  };

  const best = offers[0];

  return (
    <div className="card overflow-x-auto p-2">
      <table className="w-full text-left text-xs md:text-sm">
        <thead className="text-zinc-400 border-b border-zinc-800">
          <tr>
            {columns.map((col) => (
              <th key={col} className="px-2 py-2 font-medium">
                {getColumnHeader(col)}
              </th>
            ))}
            <th className="px-2 py-2 font-medium">Action</th>
          </tr>
        </thead>
        <tbody>
          {offers.map((offer, index) => {
            const isBest = offer.id === best?.id;
            const isSelected = selectedProviderId === offer.id;
            return (
              <tr key={offer.id} className={`border-t transition ${isSelected ? "border-red-700 bg-red-600/10 text-zinc-100" : "border-zinc-800 text-zinc-300 hover:bg-zinc-900/30"}` }>
                {columns.map(col => (
                  <td key={`${offer.id}-${col}`} className="px-2 py-2">
                    {col === "provider" ? (
                      <button onClick={() => onSelectProvider(offer)}
                        className={`rounded-md border px-2 py-0.5 font-medium transition hover:border-red-500 hover:text-red-400 ${isBest ? "border-red-700 text-red-300" : "border-zinc-700 text-white"}` }>
                        {getDisplayValue(col, offer, index)}{isBest ? " ✦" : ""}
                      </button>
                    ) : col === "savings" ? (
                      <span className={offer.originalPrice > offer.price ? "text-green-400" : "text-zinc-600"}>
                        {getDisplayValue(col, offer, index)}
                      </span>
                    ) : (
                      getDisplayValue(col, offer, index)
                    )}
                  </td>
                ))}
                <td className="px-2 py-2">
                  <button onClick={() => onAddToCart(offer)}
                    className="rounded-md bg-red-700/70 px-2 py-1 text-xs font-medium text-white hover:bg-red-700 transition whitespace-nowrap">
                    {isLoggedIn ? "Add" : "🔒 Save"}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
