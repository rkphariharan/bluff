import { ArrowLeft, Search, SkipForward } from 'lucide-react';
import { VERTICALS } from '../../data/catalogTree';
import type {
  CategoryNode,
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
}: CategoryDrilldownPanelProps) {
  if (!activeVertical && !intentResult) {
    return null;
  }

  if (isCollapsed && (!intentResult || intentResult.missingSlots.length === 0)) {
    const activeTrail = [
      selectedCategory?.label,
      selectedBrand,
      selectedProductType?.label,
      selectedModel?.label,
      selectedVariant,
    ]
      .filter(Boolean)
      .join(' · ');

    if (!activeTrail) return null;

    return (
      <section className="w-full max-w-5xl mx-auto mt-4 rounded-xl border border-[#00FF00]/20 bg-[#060905] px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
        <span className="text-slate-300 truncate">{activeTrail}</span>
        <div className="flex items-center gap-3 shrink-0">
          {onExpand && (
            <button
              type="button"
              onClick={onExpand}
              className="text-[#00FF00] hover:underline font-medium"
            >
              Change selection
            </button>
          )}
          <button
            type="button"
            onClick={onReset}
            className="text-slate-400 hover:text-slate-200"
          >
            Reset
          </button>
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
            <p className="text-sm text-slate-400 mt-1">
              {verticalMeta.description}
            </p>
          </div>
          <button
            type="button"
            onClick={onReset}
            className="text-xs text-[#00FF00] hover:underline whitespace-nowrap shrink-0"
          >
            Close
          </button>
        </div>
      </section>
    );
  }

  // Dynamic AI slot completion mode
  if (intentResult && intentResult.missingSlots.length > 0) {
    const activeSlot = intentResult.missingSlots[0];
    return (
      <section className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/30 bg-[#060905] px-6 py-6 sm:px-8">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div className="text-sm font-semibold text-slate-100">
            Completing intent for <span className="text-[#00FF00]">{intentResult.normalizedProduct}</span>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <button
              type="button"
              onClick={() => onSkipSlot(activeSlot.key)}
              className="inline-flex items-center gap-1.5 text-slate-300 hover:text-[#00FF00] transition-colors whitespace-nowrap shrink-0"
            >
              <SkipForward className="w-3.5 h-3.5" />
              <span>Skip {activeSlot.label}</span>
            </button>
            <button
              type="button"
              onClick={() => onSkipSlot()}
              className="text-[#00FF00] hover:underline font-medium whitespace-nowrap shrink-0"
            >
              Skip all & compare now
            </button>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-[#00FF00] mb-4">{activeSlot.prompt}</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {activeSlot.options.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => onSelectSlotOption(activeSlot, opt)}
              className="min-h-[48px] px-4 py-3 rounded-lg border border-[#00FF00]/25 bg-black text-slate-100 text-sm font-medium hover:border-[#00FF00] hover:bg-[#0d1508] transition-colors text-center"
            >
              {opt}
            </button>
          ))}
        </div>
      </section>
    );
  }

  // Step 1: Select a Category
  if (!selectedCategory && categories.length > 0) {
    return (
      <section className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/25 bg-[#060905] px-6 py-6 sm:px-8">
        <p className="text-xs sm:text-sm text-slate-300 mb-4">Select a category:</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(cat)}
              className="min-h-[48px] px-4 py-3 rounded-lg border border-[#00FF00]/25 bg-black text-slate-100 text-sm font-medium hover:border-[#00FF00] hover:bg-[#0d1508] transition-colors text-center"
            >
              {cat.label}
            </button>
          ))}
        </div>
      </section>
    );
  }

  if (!selectedCategory) return null;

  const breadcrumbTitle = [
    selectedCategory.label,
    selectedBrand,
    selectedProductType?.label,
    selectedModel?.label,
  ]
    .filter(Boolean)
    .join(' · ');

  const HeaderBar = (
    <div className="grid grid-cols-3 items-center mb-4">
      <div className="text-sm font-semibold text-slate-100 truncate" title={breadcrumbTitle}>
        {breadcrumbTitle}
      </div>
      <button
        type="button"
        onClick={onBack}
        className="justify-self-center inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-[#00FF00] transition-colors whitespace-nowrap shrink-0"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back</span>
      </button>
      <button
        type="button"
        onClick={onReset}
        className="justify-self-end text-xs text-[#00FF00] hover:underline whitespace-nowrap shrink-0"
      >
        Reset
      </button>
    </div>
  );

  // Step 2: Select a Brand (or Item for Fruits & Veg)
  if (!selectedBrand) {
    const items = selectedCategory.brands ?? selectedCategory.subItems ?? [];
    const promptText = selectedCategory.brands ? 'Select a brand:' : 'Select an item:';

    return (
      <section className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/25 bg-[#060905] px-6 py-6 sm:px-8">
        {HeaderBar}
        <p className="text-xs sm:text-sm text-slate-300 mb-4">{promptText}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {items.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => onSelectBrandOrItem(item)}
              className="min-h-[48px] px-4 py-3 rounded-lg border border-[#00FF00]/25 bg-black text-slate-100 text-sm font-medium hover:border-[#00FF00] hover:bg-[#0d1508] transition-colors text-center"
            >
              {item}
            </button>
          ))}
        </div>
      </section>
    );
  }

  // Leaf sub-items (e.g. Fruits & Veg -> Tomato) hand off directly to Search Strip + Compare
  if (selectedCategory.subItems) {
    return (
      <section className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/25 bg-[#060905] px-6 py-6 sm:px-8">
        {HeaderBar}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#00FF00]/25 bg-black px-5 py-4">
          <p className="text-xs sm:text-sm text-slate-300">
            Selected <span className="text-[#00FF00] font-semibold">{selectedBrand}</span>. Enter pack weight (e.g. 500g, 1kg) in the Search bar above or compare now.
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() =>
                onFocusSearchStrip(`Type weight or quality for ${selectedBrand} in the search bar above.`)
              }
              className="min-h-[40px] px-4 rounded-lg border border-[#00FF00]/35 text-xs text-slate-200 hover:border-[#00FF00] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <Search className="w-3.5 h-3.5 text-[#00FF00]" />
              <span>Type in Search bar</span>
            </button>
            <button
              type="button"
              onClick={onTriggerSearchWithSelection}
              className="min-h-[40px] px-5 rounded-lg bg-[#00FF00] text-black text-xs font-semibold hover:bg-[#a3ff1a] transition-colors whitespace-nowrap shrink-0"
            >
              Compare now
            </button>
          </div>
        </div>
      </section>
    );
  }

  // Step 3: Select Product Type sold by that Brand (e.g. Samsung -> Smartphones, Tablets, Laptops...)
  if (!selectedProductType) {
    return (
      <section className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/25 bg-[#060905] px-6 py-6 sm:px-8">
        {HeaderBar}
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <p className="text-xs sm:text-sm text-slate-300">
            Select product category for <span className="text-[#00FF00] font-medium">{selectedBrand}</span>:
          </p>
          <button
            type="button"
            onClick={() =>
              onFocusSearchStrip(
                `${selectedBrand} selected — type the exact product name in the search bar above and click Bluff.`
              )
            }
            className="inline-flex items-center gap-1.5 text-xs text-slate-300 hover:text-[#00FF00] transition-colors whitespace-nowrap shrink-0"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Or type {selectedBrand} product in Search bar</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {productTypes.map((pt) => (
            <button
              key={pt.id}
              type="button"
              onClick={() => onSelectProductType(pt)}
              className="min-h-[48px] px-4 py-3 rounded-lg border border-[#00FF00]/25 bg-black text-slate-100 text-sm font-medium hover:border-[#00FF00] hover:bg-[#0d1508] transition-colors text-center"
            >
              {pt.label}
            </button>
          ))}
        </div>
      </section>
    );
  }

  // Step 4: Select Popular Model / Product OR Type exact product in Search Bar
  if (!selectedModel) {
    return (
      <section className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/25 bg-[#060905] px-6 py-6 sm:px-8">
        {HeaderBar}
        <p className="text-xs sm:text-sm text-slate-300 mb-4">
          Select {selectedBrand} {selectedProductType.label}:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {selectedProductType.models.map((model) => (
            <button
              key={model.id}
              type="button"
              onClick={() => onSelectModel(model)}
              className="min-h-[48px] px-4 py-3 rounded-lg border border-[#00FF00]/25 bg-black text-slate-100 text-sm font-medium hover:border-[#00FF00] hover:bg-[#0d1508] transition-colors text-center"
            >
              {model.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() =>
              onFocusSearchStrip(
                `Looking for another ${selectedBrand} ${selectedProductType.label} model? Type its name in the Search bar above and press Bluff.`
              )
            }
            className="min-h-[48px] px-4 py-3 rounded-lg border border-dashed border-[#00FF00]/45 bg-[#091205] text-[#00FF00] text-sm font-medium hover:border-[#00FF00] hover:bg-[#0f1d07] transition-colors inline-flex items-center justify-center gap-2"
          >
            <Search className="w-4 h-4" />
            <span>Other model · Search above</span>
          </button>
        </div>

        <p className="mt-4 text-xs text-slate-500">
          Too many models to list? Tap &ldquo;Other model · Search above&rdquo; and type the exact model name in the search strip — {selectedBrand} is already locked in.
        </p>
      </section>
    );
  }

  // Step 5: Select Variant / Spec + Skip & Search Bar Handoff
  const variants = selectedModel.variants ?? [];
  return (
    <section className="w-full max-w-5xl mx-auto mt-5 rounded-2xl border border-[#00FF00]/25 bg-[#060905] px-6 py-6 sm:px-8">
      {HeaderBar}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <p className="text-xs sm:text-sm text-slate-300">
          {selectedModel.variantPrompt ?? `Select variant for ${selectedModel.label}:`}
        </p>
        <div className="flex items-center gap-4 text-xs">
          <button
            type="button"
            onClick={() =>
              onFocusSearchStrip(
                `Selected ${selectedModel.label}. Add color, size, or specs in the Search bar above and click Bluff.`
              )
            }
            className="inline-flex items-center gap-1.5 text-slate-300 hover:text-[#00FF00] transition-colors whitespace-nowrap shrink-0"
          >
            <Search className="w-3.5 h-3.5" />
            <span>Refine in Search bar</span>
          </button>
          <button
            type="button"
            onClick={onTriggerSearchWithSelection}
            className="inline-flex items-center gap-1.5 text-[#00FF00] hover:underline font-medium whitespace-nowrap shrink-0"
          >
            <SkipForward className="w-3.5 h-3.5" />
            <span>Skip & compare now</span>
          </button>
        </div>
      </div>

      {variants.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {variants.map((variant) => {
            const isPicked = selectedVariant === variant;
            return (
              <button
                key={variant}
                type="button"
                onClick={() => onSelectVariant(variant)}
                className={`min-h-[48px] px-4 py-3 rounded-lg border text-sm font-medium transition-colors text-center ${
                  isPicked
                    ? 'border-[#00FF00] bg-[#00FF00] text-black'
                    : 'border-[#00FF00]/25 bg-black text-slate-100 hover:border-[#00FF00] hover:bg-[#0d1508]'
                }`}
              >
                {variant}
              </button>
            );
          })}
        </div>
      )}

      <p className="mt-4 text-xs text-slate-500">
        Need a specific color or configuration not shown here? Type it in the Search bar above and hit Bluff, or click &ldquo;Skip & compare now&rdquo;.
      </p>
    </section>
  );
}
