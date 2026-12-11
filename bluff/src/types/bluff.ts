export type VerticalId =
  | 'ecom'
  | 'qcom'
  | 'food'
  | 'ride'
  | 'ticket'
  | 'news'
  | 'media';

export interface VerticalDefinition {
  id: VerticalId;
  label: string;
  active: boolean;
  description: string;
}

export interface ProductModelNode {
  id: string;
  label: string;
  variants?: string[];
  variantPrompt?: string;
}

export interface ProductTypeNode {
  id: string;
  label: string;
  models: ProductModelNode[];
}

export interface BrandCatalogNode {
  id: string;
  label: string;
  productTypes: ProductTypeNode[];
}

export interface CategoryNode {
  id: string;
  label: string;
  brands?: string[];
  subItems?: string[];
  defaultSpecHint?: string;
}

export interface SelectionToken {
  key: string;
  label: string;
  value: string;
  source: 'tab' | 'search' | 'ai';
}

export interface IntentSlot {
  key: string;
  label: string;
  prompt: string;
  options: string[];
  selectedValue?: string;
  required: boolean;
}

export interface QueueProductIntent {
  id: string;
  rawText: string;
  normalizedProduct: string;
  vertical: 'ecom' | 'qcom';
  category: string;
  brand?: string;
  filledAttributes: Record<string, string>;
  missingSlots: IntentSlot[];
  readyToSearch: boolean;
  composedQuery: string;
}

export interface QueueProductCardState extends QueueProductIntent {
  expanded: boolean;
  isLoading: boolean;
  error?: string | null;
  comparison?: ComparisonResponse | null;
}

export interface IntentAnalysisResponse {
  queryMode?: 'search' | 'chat';
  chatPrompt?: string;
  normalizedProduct: string;
  detectedVertical: 'ecom' | 'qcom';
  detectedCategory: string;
  detectedBrand?: string;
  filledAttributes: Record<string, string>;
  missingSlots: IntentSlot[];
  readyToSearch: boolean;
  composedQuery: string;
  comparisonProducts?: string[];
  queueItems?: QueueProductIntent[];
}

export interface PlatformVariantOption {
  label: string;
  priceInr: number | null;
  mrpInr?: number | null;
  priceDisplay: string;
  productTitle: string;
  url: string;
  imageUrl?: string | null;
  inStock?: boolean;
}

export interface PlatformOffer {
  platform: string;
  productTitle: string;
  priceInr: number | null;
  mrpInr?: number | null;
  priceDisplay: string;
  rating: string | null;
  eta: string;
  offerNote: string;
  url: string;
  imageUrl?: string | null;
  availableVariants?: PlatformVariantOption[];
  availabilityNote: string;
  inStock?: boolean;
  isBestDeal?: boolean;
}

export interface GroundedSourceLink {
  title: string;
  uri: string;
}

export interface ProductComparisonGroup {
  productName: string;
  summary: string;
  offers: PlatformOffer[];
}

export type ComparisonProvider = 'quickcommerceapi' | 'gemini_grounding' | 'azure_openai';

export interface ComparisonResponse {
  query: string;
  vertical: 'ecom' | 'qcom';
  pincode?: string;
  provider: ComparisonProvider;
  summary: string;
  offers: PlatformOffer[];
  productGroups?: ProductComparisonGroup[];
  sources: GroundedSourceLink[];
  disclaimer: string;
}

export interface BluffUser {
  id: string;
  name: string;
  email: string;
  mobile: string;
  provider: 'firebase' | 'direct';
  otpSkipped?: boolean;
}

export interface ReverseLocationResponse {
  city: string;
  pincode: string;
  lat: number;
  lon: number;
  source: 'gps' | 'fallback';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  suggestedSearchQuery?: string;
  suggestedProducts?: string[];
  suggestedVertical?: 'ecom' | 'qcom';
  suggestedQueueItems?: QueueProductIntent[];
  isProductRelated?: boolean;
  newsArticles?: NewsArticle[];
}

export interface ChatHistorySession {
  id: string;
  title: string;
  updatedAt: string;
  messages: ChatMessage[];
}

// Comparison basket for cross-product mode
export interface BasketItem {
  id: string;
  query: string;
  vertical: 'ecom' | 'qcom';
  category: string;
  brand?: string;
  comparison?: ComparisonResponse | null;
  isLoading?: boolean;
}

// News
export interface NewsSource {
  url: string;
  source: string;
}

export interface NewsArticle {
  title: string;
  url: string;
  publishedDate: string;
  source: string;
  summary: string;
  imageUrl?: string;
  sources?: NewsSource[]; // all outlets that covered this story
}

export type CompareMode = 'cross-platform' | 'cross-product';

export interface ChatAgentResponse {
  reply: string;
  isProductRelated: boolean;
  suggestedSearchQuery?: string;
  suggestedProducts?: string[];
  suggestedVertical?: 'ecom' | 'qcom';
  suggestedQueueItems?: QueueProductIntent[];
  autoTriggerCompare?: boolean;
  autoTriggerDrilldown?: boolean;
  drilldownBrand?: string;
  drilldownCategory?: string;
  drilldownProductType?: string;
  drilldownVertical?: 'ecom' | 'qcom';
  newsQuery?: string;
  newsArticles?: NewsArticle[];
  autoTriggerFood?: boolean;
  foodQuery?: string;
  autoTriggerRide?: boolean;
  rideFrom?: string;
  rideTo?: string;
}

export interface MultimodalSearchResponse {
  recognizedText: string;
  vertical?: 'ecom' | 'qcom';
  confidenceNote: string;
}

export type CommuteMode = 'walk_wfh' | 'bike' | 'car' | 'public_transit';
export type DeviceType = 'smartphone' | 'laptop' | 'tablet_tv' | 'mixed';
export type CheckInWindow = 'midday' | 'evening';

export interface HealthKeeperBasicInput {
  place: string;
  waterLiters: number;
  foodNotes: string;
  homeCookedMeals: number;
  outsideMeals: number;
  outdoorNatureHours: number;
  acHours: number;
  commuteMode: CommuteMode;
  commuteMinutes: number;
  sleepHours: number;
  sleepRested: 'rested' | 'moderate' | 'tired';
  screenHours: number;
  deviceType: DeviceType;
  checkInWindow: CheckInWindow;
}

export interface HealthKeeperEvaluation {
  id: string;
  createdAt: string;
  overallScorePct: number;
  pillars: {
    air: number;
    water: number;
    food: number;
    sleep: number;
  };
  screenBalanceNote: string;
  summary: string;
  suggestions: string[];
  disclaimer: string;
  inputSnapshot: HealthKeeperBasicInput;
}
