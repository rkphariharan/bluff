export type InputMode = "text" | "voice" | "image";

export type Category = "ecom" | "qcom" | "food" | "travel" | "ticket";

export type SearchRequest = {
  query: string;
  category: Category;
  mode: InputMode;
  userContext?: {
    prefersFastDelivery?: boolean;
    priceSensitive?: boolean;
    trustedBrands?: string[];
  };
};

export type Offer = {
  id: string;
  appName: string;
  title: string;
  category: Category;
  providerType: string;
  availability: string;
  price: number;
  originalPrice: number;
  rating: number;
  etaMinutes: number;
  redirectUrl: string;
  reasons: string[];
  score: number;
};

export type SearchResponse = {
  query: string;
  bestApp: string;
  offers: Offer[];
};

export type AuthUser = {
  name: string;
  email: string;
  contactNumber: string;
  linkedApps: string[];
};

export type SignupPayload = {
  name: string;
  email: string;
  contactNumber: string;
  password: string;
};

export type LoginPayload = {
  email: string;
  password: string;
};

export type AuthResponse = {
  message: string;
  user: AuthUser;
};
