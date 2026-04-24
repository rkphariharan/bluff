import { Offer } from "../lib/types";
import { Category } from "../lib/types";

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
};

export function ComparisonTable({ offers, category, onAddToCart, onSelectProvider, selectedProviderId }: Props) {
  if (!offers.length) {
    return null;
  }

  const getColumns = () => {
    if (category === "travel") {
      return ["provider", "price", "rating", "pickup", "drop", "mode"];
    }
    if (category === "ticket") {
      return ["provider", "price", "rating", "mode"];
    }
    if (category === "food") {
      return ["provider", "price", "rating", "delivery"];
    }
    return ["provider", "price", "rating"];
  };

  const columns = getColumns();
  const getDisplayValue = (col: string, offer: ExtendedOffer, index: number) => {
    switch (col) {
      case "provider":
        return `${offer.providerNumber || index + 1}`;
      case "price":
        return `₹${offer.price.toFixed(0)}`;
      case "rating":
        return `★ ${offer.rating.toFixed(1)}`;
      case "pickup":
        return offer.pickupTime || "—";
      case "drop":
        return offer.dropTime || "—";
      case "delivery":
        return offer.deliveryTime || "—";
      case "mode":
        return offer.transportMode ? offer.transportMode.toUpperCase() : "—";
      default:
        return "—";
    }
  };

  const getColumnHeader = (col: string) => {
    switch (col) {
      case "provider":
        return "Provider";
      case "price":
        return "Price";
      case "rating":
        return "Rating";
      case "pickup":
        return "Pickup";
      case "drop":
        return "Drop";
      case "delivery":
        return "Delivery";
      case "mode":
        return "Mode";
      default:
        return "";
    }
  };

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
          {offers.map((offer, index) => (
            <tr
              key={offer.id}
              className={`border-t transition ${
                selectedProviderId === offer.id
                  ? "border-red-700 bg-red-600/10 text-zinc-100"
                  : "border-zinc-800 text-zinc-300 hover:bg-zinc-900/30"
              }`}
            >
              {columns.map((col) => (
                <td key={`${offer.id}-${col}`} className="px-2 py-2">
                  {col === "provider" ? (
                    <button
                      onClick={() => onSelectProvider(offer)}
                      className="rounded-md border border-zinc-700 px-2 py-0.5 font-medium text-white transition hover:border-red-500 hover:text-red-400"
                    >
                      {getDisplayValue(col, offer, index)}
                    </button>
                  ) : (
                    getDisplayValue(col, offer, index)
                  )}
                </td>
              ))}
              <td className="px-2 py-2">
                <button
                  onClick={() => onAddToCart(offer)}
                  className="rounded-md bg-red-700/70 px-2 py-1 text-xs font-medium text-white hover:bg-red-700 transition"
                >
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
