import { ArrowLeft, CheckSquare, Loader2, Plus, Search, SkipForward, Square } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { fetchModelsApi } from '../../services/api';
import { VERTICALS } from '../../data/catalogTree';
import type {
  BasketItem,
  CategoryNode,
  CompareMode,
  IntentAnalysisResponse,
  IntentSlot,
  ProductModelNode,
  ProductTypeNode,
  VerticalId,
} from '../../types/bluff';

interface CategoryDrilldownPanelProps {
  activeVertical: VerticalId | null;
  categories: CategoryNode[];
  productTypes: ProductTypeNode[];
  selectedCategory: CategoryNode | null;
  selectedBrand: string | null;
  selectedProductType: ProductTypeNode | null;
  selectedModel: ProductModelNode | null;
  selectedVariant: string | null;
  intentResult: IntentAnalysisResponse | null;
  isCollapsed?: boolean;
  onExpand?: () => void;
  onSelectCategory: (cat: CategoryNode) => void;
  onSelectBrandOrItem: (value: string) => void;
  onSelectProductType: (productType: ProductTypeNode) => void;
  onSelectModel: (model: ProductModelNode) => void;
  onSelectVariant: (variant: string) => void;
  onSelectSlotOption: (slot: IntentSlot, option: string) => void;
  onSkipSlot: (slotKey?: string) => void;
  onBack: () => void;
  onReset: () => void;
  onFocusSearchStrip: (notice: string) => void;
  onTriggerSearchWithSelection: () => void;
  // Basket + compare mode
  compareMode: CompareMode;
  onSetCompareMode: (mode: CompareMode) => void;
  basket: BasketItem[];
  onAddToBasket: (item: Omit<BasketItem, 'id'>) => void;
  onRemoveFromBasket: (id: string) => void;
  onRunCrossProductComparison: () => void;
  onJumpToBrandLevel: () => void;
}

// Cache for dynamic model results — keyed by brand+productType+vertical
const modelCache = new Map<string, ProductModelNode[]>();

// Dynamic model step — fetches models from LLM on mount
function DynamicModelStep({
  brand,
  productType,
  vertical,
  category,
  compareMode,
  basket,
  onSelectModel,
  onAddToBasket,
  onJumpToBrandLevel,
  onFocusSearchStrip,
  HeaderBar,
  BasketBar,
  isMultiSelect,
}: {
  brand: string;
  productType: ProductTypeNode;
  vertical: 'ecom' | 'qcom';
  category: CategoryNode;
  compareMode: CompareMode;
  basket: BasketItem[];
  onSelectModel: (m: ProductModelNode) => void;
  onAddToBasket: (item: Omit<BasketItem, 'id'>) => void;
  onJumpToBrandLevel: () => void;
  onFocusSearchStrip: (notice: string) => void;
  HeaderBar: React.ReactNode;
  BasketBar: React.ReactNode;
  isMultiSelect: boolean;
}) {
  const [models, setModels] = useState<ProductModelNode[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Cross-platform multi-select: user picks multiple models to compare each across platforms
  const [crossPlatformSelected, setCrossPlatformSelected] = useState<Set<string>>(new Set());
  const [multiSelectMode, setMultiSelectMode] = useState(false);

  const load = useCallback(async () => {
    const cacheKey = `${brand}|${productType.label}|${vertical}`;
    const cached = modelCache.get(cacheKey);
    if (cached) { setModels(cached); setIsLoading(false); return; }
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchModelsApi(brand, productType.label, vertical) as Array<{ id: string; label: string; variants: string[]; variantPrompt: string }>;
      const result = data.map((m) => ({ id: m.id, label: m.label, variants: m.variants, variantPrompt: m.variantPrompt }));
      modelCache.set(cacheKey, result);
      setModels(result);
    } catch {
      setError('Could not load models. Type in the search bar above.');
    } finally {
      setIsLoading(false);
    }
  }, [brand, productType.label, vertical]);

  useEffect(() => { void load(); }, [load]);

  const toggleCrossPlatform = (label: string) => {
    setCrossPlatformSelected((prev) => {
      const next = new Set(prev);
      if (next.has(label)) next.delete(label); else next.add(label);
      return next;
    });
  };

  const activeCrossPlat = compareMode === 'cross-platform' && multiSelectMode;

  return (
    <>
      <section className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/25 bg-[#060905] px-6 py-6 sm:px-8">
        {HeaderBar}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <p className="text-xs sm:text-sm text-slate-300">
            {brand} {productType.label}
            {isMultiSelect && <span className="ml-2 text-[#00FF00] font-medium">· Multi-select ON — tap to add to basket</span>}
            {activeCrossPlat && <span className="ml-2 text-[#00FF00] font-medium">· Select multiple to compare across platforms</span>}
          </p>
          <div className="flex items-center gap-3">
            {/* Cross-platform multi-select toggle */}
            {compareMode === 'cross-platform' && !isMultiSelect && (
              <button type="button"
                onClick={() => { setMultiSelectMode((p) => !p); setCrossPlatformSelected(new Set()); }}
                className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                  multiSelectMode ? 'border-[#00FF00] bg-[#00FF00] text-black' : 'border-white/20 text-slate-400 hover:border-[#00FF00]/50'
                }`}>
                {multiSelectMode ? 'Multi ON' : 'Multi-select'}
              </button>
            )}
            {isMultiSelect && basket.length > 0 && (
              <button type="button" onClick={onJumpToBrandLevel} className="text-xs text-[#00FF00] hover:underline shrink-0">
                + Pick another brand
              </button>
            )}
          </div>
        </div>

        {isLoading && (
          <div className="py-8 flex items-center justify-center gap-2 text-sm text-slate-300">
            <Loader2 className="w-4 h-4 text-[#00FF00] animate-spin" />
            <span>Loading {brand} {productType.label} lineup...</span>
          </div>
        )}

        {error && !isLoading && (
          <div className="py-4 text-center text-xs text-slate-400">{error}</div>
        )}

        {!isLoading && models.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {models.map((model) => {
              const inBasket = basket.some((b) => b.query.toLowerCase().includes(model.label.toLowerCase()));
              const inCrossPlat = crossPlatformSelected.has(model.label);
              return (
                <button key={model.id} type="button"
                  onClick={() => {
                    // Don't prepend brand if model label already starts with it
                    const q = model.label.toLowerCase().startsWith(brand.toLowerCase()) ? model.label : `${brand} ${model.label}`;
                    if (isMultiSelect) {
                      if (!inBasket) onAddToBasket({ query: q, vertical, category: category.label, brand });
                    } else if (activeCrossPlat) {
                      toggleCrossPlatform(model.label);
                    } else {
                      onSelectModel(model);
                    }
                  }}
                  className={`min-h-[48px] px-4 py-3 rounded-lg border text-sm font-medium transition-colors text-center inline-flex items-center justify-center gap-2 ${
                    inBasket || inCrossPlat ? 'border-[#00FF00] bg-[#00FF00]/15 text-[#00FF00]' : 'border-[#00FF00]/25 bg-black text-slate-100 hover:border-[#00FF00] hover:bg-[#0d1508]'
                  }`}>
                  {(isMultiSelect || activeCrossPlat) && (inBasket || inCrossPlat ? <CheckSquare className="w-4 h-4 shrink-0" /> : <Square className="w-4 h-4 shrink-0 text-slate-500" />)}
                  {model.label}
                </button>
              );
            })}
            <button type="button" onClick={() => onFocusSearchStrip(`Looking for another ${brand} ${productType.label}? Type it above.`)}
              className="min-h-[48px] px-4 py-3 rounded-lg border border-dashed border-[#00FF00]/45 bg-[#091205] text-[#00FF00] text-sm font-medium hover:border-[#00FF00] hover:bg-[#0f1d07] transition-colors inline-flex items-center justify-center gap-2">
              <Search className="w-4 h-4" /><span>Other model · Search above</span>
            </button>
          </div>
        )}

        {/* Cross-platform multi-select: Compare selected button */}
        {activeCrossPlat && crossPlatformSelected.size >= 2 && (
          <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-[#00FF00]/40 bg-black px-4 py-3">
            <div className="flex flex-wrap gap-2">
              {Array.from(crossPlatformSelected).map((label) => (
                <span key={label} className="px-2.5 py-1 rounded-md border border-[#00FF00]/40 bg-[#0d1508] text-xs text-slate-100">
                  {brand} {label}
                </span>
              ))}
            </div>
            <button type="button"
              onClick={() => {
                Array.from(crossPlatformSelected).forEach((label) => {
                  const q = label.toLowerCase().startsWith(brand.toLowerCase()) ? label : `${brand} ${label}`;
                  onAddToBasket({ query: q, vertical, category: category.label, brand });
                });
                setCrossPlatformSelected(new Set());
                setMultiSelectMode(false);
              }}
              className="px-4 py-1.5 rounded-lg bg-[#00FF00] text-black text-xs font-semibold hover:bg-[#a3ff1a] shrink-0">
              Compare {crossPlatformSelected.size} products
            </button>
          </div>
        )}
      </section>
      {BasketBar}
    </>
  );
}

export function CategoryDrilldownPanel({
  activeVertical,
  categories,
  productTypes,
  selectedCategory,
  selectedBrand,
  selectedProductType,
  selectedModel,
  selectedVariant,
  intentResult,
  isCollapsed = false,
  onExpand,
  onSelectCategory,
  onSelectBrandOrItem,
  onSelectProductType,
  onSelectModel,
  onSelectVariant,
  onSelectSlotOption,
  onSkipSlot,
  onBack,
  onReset,
  onFocusSearchStrip,
  onTriggerSearchWithSelection,
  compareMode,
  onSetCompareMode,
  basket,
  onAddToBasket,
  onRemoveFromBasket,
  onRunCrossProductComparison,
  onJumpToBrandLevel,
}: CategoryDrilldownPanelProps) {
  if (!activeVertical && !intentResult) return null;

  if (isCollapsed && (!intentResult || intentResult.missingSlots.length === 0)) {
    const activeTrail = [selectedCategory?.label, selectedBrand, selectedProductType?.label, selectedModel?.label, selectedVariant]
      .filter(Boolean).join(' · ');
    if (!activeTrail) return null;
    return (
      <section className="w-full max-w-5xl mx-auto mt-4 rounded-xl border border-[#00FF00]/20 bg-[#060905] px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
        <span className="text-slate-300 truncate">{activeTrail}</span>
        <div className="flex items-center gap-3 shrink-0">
          {onExpand && <button type="button" onClick={onExpand} className="text-[#00FF00] hover:underline font-medium">Change selection</button>}
          <button type="button" onClick={onReset} className="text-slate-400 hover:text-slate-200">Reset</button>
        </div>
      </section>
    );
  }

  const verticalMeta = VERTICALS.find((v) => v.id === activeVertical);
  if (verticalMeta && !verticalMeta.active && !intentResult) {
    return (
      <section className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/25 bg-[#060905] px-6 py-6">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-100">{verticalMeta.label}</h2>
            <p className="text-sm text-slate-400 mt-1">{verticalMeta.description}</p>
          </div>
          <button type="button" onClick={onReset} className="text-xs text-[#00FF00] hover:underline whitespace-nowrap shrink-0">Close</button>
        </div>
      </section>
    );
  }

  // AI slot completion mode
  if (intentResult && intentResult.missingSlots.length > 0) {
    const activeSlot = intentResult.missingSlots[0];
    return (
      <section className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/30 bg-[#060905] px-6 py-6 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div className="text-sm font-semibold text-slate-100">
            Completing: <span className="text-[#00FF00]">{intentResult.normalizedProduct}</span>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <button type="button" onClick={() => onSkipSlot(activeSlot.key)} className="inline-flex items-center gap-1.5 text-slate-300 hover:text-[#00FF00] transition-colors">
              <SkipForward className="w-3.5 h-3.5" /><span>Skip {activeSlot.label}</span>
            </button>
            <button type="button" onClick={() => onSkipSlot()} className="text-[#00FF00] hover:underline font-medium">Skip all & compare now</button>
          </div>
        </div>
        <p className="text-xs sm:text-sm text-[#00FF00] mb-4">{activeSlot.prompt}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {activeSlot.options.map((opt) => (
            <button key={opt} type="button" onClick={() => onSelectSlotOption(activeSlot, opt)}
              className="min-h-[48px] px-4 py-3 rounded-lg border border-[#00FF00]/25 bg-black text-slate-100 text-sm font-medium hover:border-[#00FF00] hover:bg-[#0d1508] transition-colors text-center">
              {opt}
            </button>
          ))}
        </div>
      </section>
    );
  }

  const breadcrumbTitle = [selectedCategory?.label, selectedBrand, selectedProductType?.label, selectedModel?.label]
    .filter(Boolean).join(' · ');

  // Compare mode toggle + basket bar (shown whenever basket has items or we're deep in drill-down)
  const BasketBar = basket.length > 0 ? (
    <div className="w-full max-w-5xl mx-auto mt-3 rounded-xl border border-[#00FF00]/40 bg-[#060905] px-4 py-3 flex flex-wrap items-center gap-3">
      <div className="flex items-center gap-2 flex-wrap flex-1 min-w-0">
        <span className="text-xs text-slate-400 shrink-0">Basket:</span>
        {basket.map((b) => (
          <span key={b.id} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#00FF00]/40 bg-[#0d1508] text-xs text-slate-100">
            {b.query}
            <button type="button" onClick={() => onRemoveFromBasket(b.id)} className="text-slate-400 hover:text-red-300 ml-0.5">×</button>
          </span>
        ))}
        {basket.length < 3 && (
          <span className="text-xs text-slate-500">+ select more to compare</span>
        )}
      </div>
      <button
        type="button"
        onClick={onRunCrossProductComparison}
        disabled={basket.length < 2}
        className="px-4 py-1.5 rounded-lg bg-[#00FF00] text-black text-xs font-semibold hover:bg-[#a3ff1a] transition-colors disabled:opacity-40 shrink-0"
      >
        Compare {basket.length} products
      </button>
    </div>
  ) : null;

  // Compare mode toggle
  const CompareModeToggle = (
    <div className="flex items-center gap-2 text-xs shrink-0">
      <button
        type="button"
        onClick={() => onSetCompareMode('cross-platform')}
        className={`px-3 py-1.5 rounded-lg border transition-colors ${compareMode === 'cross-platform' ? 'border-[#00FF00] bg-[#00FF00] text-black font-semibold' : 'border-white/15 text-slate-400 hover:border-[#00FF00]/50'}`}
      >
        Cross-Platform
      </button>
      <button
        type="button"
        onClick={() => onSetCompareMode('cross-product')}
        className={`px-3 py-1.5 rounded-lg border transition-colors ${compareMode === 'cross-product' ? 'border-[#00FF00] bg-[#00FF00] text-black font-semibold' : 'border-white/15 text-slate-400 hover:border-[#00FF00]/50'}`}
      >
        Cross-Product
      </button>
    </div>
  );

  const HeaderBar = (
    <div className="flex items-center justify-between gap-3 mb-4 flex-wrap">
      <div className="flex items-center gap-2 min-w-0">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-[#00FF00] transition-colors shrink-0">
          <ArrowLeft className="w-3.5 h-3.5" /><span>Back</span>
        </button>
        <span className="text-sm font-semibold text-slate-100 truncate">{breadcrumbTitle}</span>
      </div>
      <div className="flex items-center gap-3 shrink-0">
        {CompareModeToggle}
        <button type="button" onClick={onReset} className="text-xs text-[#00FF00] hover:underline">Reset</button>
      </div>
    </div>
  );

  // Step 1: Category
  if (!selectedCategory && categories.length > 0) {
    return (
      <>
        <section className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/25 bg-[#060905] px-6 py-6 sm:px-8">
          <div className="flex items-center justify-between mb-4">
            <p className="text-xs sm:text-sm text-slate-300">Select a category:</p>
            {CompareModeToggle}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {categories.map((cat) => (
              <button key={cat.id} type="button" onClick={() => onSelectCategory(cat)}
                className="min-h-[48px] px-4 py-3 rounded-lg border border-[#00FF00]/25 bg-black text-slate-100 text-sm font-medium hover:border-[#00FF00] hover:bg-[#0d1508] transition-colors text-center">
                {cat.label}
              </button>
            ))}
          </div>
        </section>
        {BasketBar}
      </>
    );
  }

  if (!selectedCategory) return null;

  // Step 2: Brand
  if (!selectedBrand) {
    const items = selectedCategory.brands ?? selectedCategory.subItems ?? [];
    return (
      <>
        <section className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/25 bg-[#060905] px-6 py-6 sm:px-8">
          {HeaderBar}
          <p className="text-xs sm:text-sm text-slate-300 mb-4">{selectedCategory.brands ? 'Select a brand:' : 'Select an item:'}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {items.map((item) => (
              <button key={item} type="button" onClick={() => onSelectBrandOrItem(item)}
                className="min-h-[48px] px-4 py-3 rounded-lg border border-[#00FF00]/25 bg-black text-slate-100 text-sm font-medium hover:border-[#00FF00] hover:bg-[#0d1508] transition-colors text-center">
                {item}
              </button>
            ))}
          </div>
        </section>
        {BasketBar}
      </>
    );
  }

  // Leaf sub-items (Fruits & Veg etc.)
  if (selectedCategory.subItems) {
    return (
      <>
        <section className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/25 bg-[#060905] px-6 py-6 sm:px-8">
          {HeaderBar}
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#00FF00]/25 bg-black px-5 py-4">
            <p className="text-xs sm:text-sm text-slate-300">
              Selected <span className="text-[#00FF00] font-semibold">{selectedBrand}</span>. Enter pack weight or compare now.
            </p>
            <div className="flex items-center gap-3">
              {compareMode === 'cross-product' && (
                <button type="button"
                  onClick={() => onAddToBasket({ query: selectedBrand, vertical: activeVertical as 'ecom' | 'qcom', category: selectedCategory.label })}
                  className="min-h-[40px] px-4 rounded-lg border border-[#00FF00]/35 text-xs text-[#00FF00] hover:border-[#00FF00] inline-flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5" /><span>Add to basket</span>
                </button>
              )}
              <button type="button" onClick={() => onFocusSearchStrip(`Type weight for ${selectedBrand} above.`)}
                className="min-h-[40px] px-4 rounded-lg border border-[#00FF00]/35 text-xs text-slate-200 hover:border-[#00FF00] inline-flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5 text-[#00FF00]" /><span>Refine in Search</span>
              </button>
              <button type="button" onClick={onTriggerSearchWithSelection}
                className="min-h-[40px] px-5 rounded-lg bg-[#00FF00] text-black text-xs font-semibold hover:bg-[#a3ff1a] transition-colors">
                Compare now
              </button>
            </div>
          </div>
        </section>
        {BasketBar}
      </>
    );
  }

  // Step 3: Product Type
  if (!selectedProductType) {
    return (
      <>
        <section className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/25 bg-[#060905] px-6 py-6 sm:px-8">
          {HeaderBar}
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <p className="text-xs sm:text-sm text-slate-300">Select product type for <span className="text-[#00FF00] font-medium">{selectedBrand}</span>:</p>
            <button type="button" onClick={() => onFocusSearchStrip(`${selectedBrand} selected — type exact product in search bar.`)}
              className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-[#00FF00] transition-colors">
              <Search className="w-3.5 h-3.5" /><span>Type in Search bar</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {productTypes.map((pt) => (
              <button key={pt.id} type="button" onClick={() => onSelectProductType(pt)}
                className="min-h-[48px] px-4 py-3 rounded-lg border border-[#00FF00]/25 bg-black text-slate-100 text-sm font-medium hover:border-[#00FF00] hover:bg-[#0d1508] transition-colors text-center">
                {pt.label}
              </button>
            ))}
          </div>
        </section>
        {BasketBar}
      </>
    );
  }

  // Step 4: Model list — dynamic fetch from LLM
  if (!selectedModel) {
    // Multi-select is ON for cross-product mode, OR when user explicitly enables it in cross-platform
    const isMultiSelect = compareMode === 'cross-product';
    return (
      <DynamicModelStep
        brand={selectedBrand}
        productType={selectedProductType}
        vertical={activeVertical as 'ecom' | 'qcom'}
        category={selectedCategory}
        compareMode={compareMode}
        basket={basket}
        onSelectModel={onSelectModel}
        onAddToBasket={onAddToBasket}
        onJumpToBrandLevel={onJumpToBrandLevel}
        onFocusSearchStrip={onFocusSearchStrip}
        HeaderBar={HeaderBar}
        BasketBar={BasketBar}
        isMultiSelect={isMultiSelect}
      />
    );
  }

  // Step 5: Variant selection
  const variants = selectedModel.variants ?? [];
  const isMultiSelect = compareMode === 'cross-product';
  return (
    <>
      <section className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/25 bg-[#060905] px-6 py-6 sm:px-8">
        {HeaderBar}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <p className="text-xs sm:text-sm text-slate-300">
            {selectedModel.variantPrompt ?? `Select variant for ${selectedModel.label}:`}
          </p>
          <div className="flex items-center gap-4 text-xs">
            <button type="button" onClick={() => onFocusSearchStrip(`Selected ${selectedModel.label}. Add colour or specs above.`)}
              className="inline-flex items-center gap-1.5 text-slate-300 hover:text-[#00FF00] transition-colors">
              <Search className="w-3.5 h-3.5" /><span>Refine in Search</span>
            </button>
            <button type="button" onClick={onTriggerSearchWithSelection}
              className="inline-flex items-center gap-1.5 text-[#00FF00] hover:underline font-medium">
              <SkipForward className="w-3.5 h-3.5" /><span>Skip & compare now</span>
            </button>
          </div>
        </div>
        {variants.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {variants.map((variant) => {
              const variantQuery = `${selectedBrand} ${selectedModel.label} ${variant}`;
              const inBasket = basket.some((b) => b.query.toLowerCase() === variantQuery.toLowerCase());
              const isPicked = selectedVariant === variant;
              return (
                <button key={variant} type="button"
                  onClick={() => {
                    if (isMultiSelect) {
                      if (!inBasket) onAddToBasket({ query: variantQuery, vertical: activeVertical as 'ecom' | 'qcom', category: selectedCategory.label, brand: selectedBrand });
                    } else {
                      onSelectVariant(variant);
                    }
                  }}
                  className={`min-h-[48px] px-4 py-3 rounded-lg border text-sm font-medium transition-colors text-center inline-flex items-center justify-center gap-2 ${
                    inBasket || isPicked
                      ? 'border-[#00FF00] bg-[#00FF00] text-black'
                      : 'border-[#00FF00]/25 bg-black text-slate-100 hover:border-[#00FF00] hover:bg-[#0d1508]'
                  }`}
                >
                  {isMultiSelect && (inBasket ? <CheckSquare className="w-4 h-4 shrink-0" /> : <Square className="w-4 h-4 shrink-0 text-slate-500" />)}
                  {variant}
                </button>
              );
            })}
          </div>
        )}
      </section>
      {BasketBar}
    </>
  );
}
