import { useCallback, useMemo, useRef, useState } from 'react';
import {
  ECOM_CATEGORIES,
  QCOM_CATEGORIES,
  getProductTypesForBrand,
} from '../data/catalogTree';
import {
  EMPTY_LOCATION,
  getLocationFromCoords,
  getLocationFromPincode,
} from '../data/indianLocations';
import {
  analyzeIntentApi,
  comparePricesApi,
  reverseGeocodeApi,
} from '../services/api';
import type {
  BasketItem,
  CategoryNode,
  CompareMode,
  ComparisonResponse,
  IntentAnalysisResponse,
  IntentSlot,
  ProductModelNode,
  ProductTypeNode,
  QueueProductCardState,
  QueueProductIntent,
  VerticalId,
} from '../types/bluff';
import type { IndianLocationPreset } from '../data/indianLocations';

export interface UseBluffFlowOptions {
  onRedirectToChat?: (prompt: string) => void;
}

export function useBluffFlow(options?: UseBluffFlowOptions) {
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  // Product comparison cache — keyed by "query|vertical|pincode" to avoid re-fetching same product
  const comparisonCache = useRef<Map<string, ComparisonResponse>>(new Map());

  const [searchText, setSearchText] = useState('');
  const [searchNotice, setSearchNotice] = useState<string | null>(null);
  const [activeVertical, setActiveVertical] = useState<VerticalId | null>(null);
  const [location, setLocation] = useState<IndianLocationPreset>(EMPTY_LOCATION);
  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<CategoryNode | null>(null);
  const [selectedBrand, setSelectedBrand] = useState<string | null>(null);
  const [selectedProductType, setSelectedProductType] = useState<ProductTypeNode | null>(null);
  const [selectedModel, setSelectedModel] = useState<ProductModelNode | null>(null);
  const [selectedVariant, setSelectedVariant] = useState<string | null>(null);
  const [isDrilldownCollapsed, setIsDrilldownCollapsed] = useState(false);

  const [filledSlots, setFilledSlots] = useState<Record<string, string>>({});
  const [skippedSlots, setSkippedSlots] = useState<string[]>([]);
  const [intentResult, setIntentResult] = useState<IntentAnalysisResponse | null>(null);
  const [comparison, setComparison] = useState<ComparisonResponse | null>(null);
  const [productQueue, setProductQueue] = useState<QueueProductCardState[]>([]);

  // Comparison basket + mode
  const [compareMode, setCompareMode] = useState<CompareMode>('cross-platform');
  const [basket, setBasket] = useState<BasketItem[]>([]);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isComparing, setIsComparing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const categoriesForVertical = useMemo<CategoryNode[]>(() => {
    if (activeVertical === 'ecom') return ECOM_CATEGORIES;
    if (activeVertical === 'qcom') return QCOM_CATEGORIES;
    return [];
  }, [activeVertical]);

  const productTypesForBrand = useMemo<ProductTypeNode[]>(() => {
    if (!selectedCategory || !selectedBrand) return [];
    return getProductTypesForBrand(selectedCategory.label, selectedBrand);
  }, [selectedCategory, selectedBrand]);

  const scrollToResults = useCallback((targetId = 'comparison-results') => {
    setTimeout(() => {
      document.getElementById(targetId)?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 80);
  }, []);

  const focusSearchStrip = useCallback((notice?: string) => {
    if (notice) {
      setSearchNotice(notice);
    }
    searchInputRef.current?.focus();
    searchInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, []);

  const syncDrilldownTokensFromIntent = useCallback((analysis: IntentAnalysisResponse) => {
    const list = analysis.detectedVertical === 'qcom' ? QCOM_CATEGORIES : ECOM_CATEGORIES;
    const catMatch = list.find(
      (c) =>
        c.label.toLowerCase() === analysis.detectedCategory.toLowerCase() ||
        analysis.detectedCategory.toLowerCase().includes(c.label.toLowerCase())
    );
    if (catMatch) {
      setSelectedCategory(catMatch);
      if (analysis.detectedBrand) {
        const brandMatch = (catMatch.brands ?? catMatch.subItems ?? []).find(
          (b) => b.toLowerCase() === analysis.detectedBrand!.toLowerCase()
        );
        if (brandMatch) {
          setSelectedBrand(brandMatch);
        }
      }
    }
  }, []);

  // Sync strip text → auto-navigate tiles via LLM intent
  const syncStripToTiles = useCallback((analysis: IntentAnalysisResponse) => {
    if (analysis.detectedVertical) setActiveVertical(analysis.detectedVertical);
    syncDrilldownTokensFromIntent(analysis);
  }, [syncDrilldownTokensFromIntent]);

  const triggerDrilldownFromChat = useCallback((brand: string, category: string, vertical: 'ecom' | 'qcom', productTypeHint?: string) => {
    setErrorMessage(null);
    setSearchNotice(null);
    setComparison(null);
    setProductQueue([]);
    setIntentResult(null);
    setIsDrilldownCollapsed(false);
    setActiveVertical(vertical);
    const list = vertical === 'qcom' ? QCOM_CATEGORIES : ECOM_CATEGORIES;
    // Find catalog category (e.g. "Electronics", "Home & Kitchen")
    const catMatch = list.find(
      (c) => c.label.toLowerCase().includes(category.toLowerCase()) ||
             category.toLowerCase().includes(c.label.toLowerCase())
    );
    if (catMatch) {
      setSelectedCategory(catMatch);
      const brandMatch = (catMatch.brands ?? catMatch.subItems ?? []).find(
        (b) => b.toLowerCase() === brand.toLowerCase()
      );
      const resolvedBrand = brandMatch ?? brand;
      setSelectedBrand(resolvedBrand);
      // Auto-select product type if hint provided or only one exists
      const types = getProductTypesForBrand(catMatch.label, resolvedBrand);
      if (productTypeHint) {
        const ptMatch = types.find(
          (t) => t.label.toLowerCase().includes(productTypeHint.toLowerCase()) ||
                 productTypeHint.toLowerCase().includes(t.label.toLowerCase())
        );
        setSelectedProductType(ptMatch ?? (types.length === 1 ? types[0] : null));
      } else if (types.length === 1) {
        setSelectedProductType(types[0]);
      } else {
        setSelectedProductType(null);
      }
    } else {
      setSelectedBrand(brand);
      setSelectedProductType(null);
    }
    setSelectedModel(null);
    setSelectedVariant(null);
    setFilledSlots({});
    setSkippedSlots([]);
  }, []);
  const jumpToModelLevel = useCallback(() => {
    setSelectedModel(null);
    setSelectedVariant(null);
    setIntentResult(null);
    setComparison(null);
    setIsDrilldownCollapsed(false);
    setSearchNotice('Product added. Pick another model to compare.');
  }, []);

  // Jump back to brand level so user can pick next product without going all the way back
  const jumpToBrandLevel = useCallback(() => {
    setSelectedProductType(null);
    setSelectedModel(null);
    setSelectedVariant(null);
    setIntentResult(null);
    setComparison(null);
    setIsDrilldownCollapsed(false);
    setSearchNotice('Product added to basket. Pick another brand or model to compare.');
  }, []);

  // Basket operations
  const addToBasket = useCallback((item: Omit<BasketItem, 'id'>) => {
    setBasket((prev) => {
      if (prev.length >= 3) return prev; // max 3
      if (prev.some((b) => b.query.toLowerCase() === item.query.toLowerCase())) return prev;
      return [...prev, { ...item, id: `basket-${Date.now()}` }];
    });
    // If same brand already in basket, jump to model level; otherwise jump to brand level
    setBasket((prev) => {
      const sameBrand = prev.some((b) => b.brand && item.brand && b.brand.toLowerCase() === item.brand.toLowerCase());
      if (sameBrand) {
        jumpToModelLevel();
      } else {
        jumpToBrandLevel();
      }
      return prev;
    });
  }, [jumpToModelLevel, jumpToBrandLevel]);

  const removeFromBasket = useCallback((id: string) => {
    setBasket((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const clearBasket = useCallback(() => setBasket([]), []);

  const fetchBasketItemComparison = useCallback(async (basketId: string, query: string, vertical: 'ecom' | 'qcom', category?: string, brand?: string) => {
    const cacheKey = `${query.toLowerCase()}|${vertical}|${location.pincode}`;
    const cached = comparisonCache.current.get(cacheKey);
    if (cached) {
      setBasket((prev) => prev.map((b) => b.id === basketId ? { ...b, isLoading: false, comparison: cached } : b));
      return;
    }
    setBasket((prev) => prev.map((b) => b.id === basketId ? { ...b, isLoading: true } : b));
    try {
      const res = await comparePricesApi({
        query,
        vertical,
        category,
        brand,
        lat: location.lat,
        lon: location.lon,
        pincode: location.pincode,
      });
      comparisonCache.current.set(cacheKey, res);
      setBasket((prev) => prev.map((b) => b.id === basketId ? { ...b, isLoading: false, comparison: res } : b));
    } catch {
      setBasket((prev) => prev.map((b) => b.id === basketId ? { ...b, isLoading: false } : b));
    }
  }, [location]);

  const runCrossProductComparison = useCallback(async () => {
    const items = basket.filter((b) => !b.comparison && !b.isLoading);
    await Promise.all(items.map((b) => fetchBasketItemComparison(b.id, b.query, b.vertical, b.category, b.brand)));
  }, [basket, fetchBasketItemComparison]);

  const fetchComparisonForQueueItem = useCallback(
    async (item: Pick<QueueProductCardState, 'id' | 'composedQuery' | 'vertical' | 'category' | 'brand' | 'filledAttributes'>) => {
      const cacheKey = `${item.composedQuery.toLowerCase()}|${item.vertical}|${location.pincode}`;
      const cached = comparisonCache.current.get(cacheKey);
      if (cached) {
        setProductQueue((prev) =>
          prev.map((q) => (q.id === item.id ? { ...q, isLoading: false, comparison: cached } : q))
        );
        return;
      }

      setProductQueue((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, isLoading: true, error: null, expanded: true } : q))
      );
      try {
        const res = await comparePricesApi({
          query: item.composedQuery,
          vertical: item.vertical,
          category: item.category,
          brand: item.brand,
          attributes: item.filledAttributes,
          lat: location.lat,
          lon: location.lon,
          pincode: location.pincode,
        });
        comparisonCache.current.set(cacheKey, res);
        setProductQueue((prev) =>
          prev.map((q) => (q.id === item.id ? { ...q, isLoading: false, comparison: res } : q))
        );
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to fetch comparison.';
        setProductQueue((prev) =>
          prev.map((q) => (q.id === item.id ? { ...q, isLoading: false, error: msg } : q))
        );
      }
    },
    [location.lat, location.lon, location.pincode]
  );

  const loadQueueItems = useCallback(
    async (items: QueueProductIntent[]) => {
      if (items.length === 0) return;
      setComparison(null);
      setIntentResult(null);
      setIsDrilldownCollapsed(true);
      setErrorMessage(null);

      const initialCards: QueueProductCardState[] = items.map((item) => ({
        ...item,
        expanded: true,
        isLoading: item.readyToSearch && item.missingSlots.length === 0,
        error: null,
        comparison: null,
      }));
      setProductQueue(initialCards);
      scrollToResults('multi-item-queue');

      const readyItems = initialCards.filter((c) => c.isLoading);
      if (readyItems.length > 0) {
        await Promise.all(readyItems.map((item) => fetchComparisonForQueueItem(item)));
      }
    },
    [fetchComparisonForQueueItem, scrollToResults]
  );

  const toggleQueueItemExpand = useCallback((itemId: string) => {
    setProductQueue((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, expanded: !item.expanded } : item))
    );
  }, []);

  const selectQueueItemSlot = useCallback(
    async (itemId: string, slot: IntentSlot, option: string) => {
      let itemForCompare: QueueProductCardState | null = null;
      setProductQueue((prev) =>
        prev.map((item) => {
          if (item.id !== itemId) return item;
          const nextFilled = { ...item.filledAttributes, [slot.key]: option };
          const remaining = item.missingSlots.filter((s) => s.key !== slot.key);
          const alreadyInText = item.composedQuery.toLowerCase().includes(option.toLowerCase());
          const updatedQuery = alreadyInText
            ? item.composedQuery
            : `${item.composedQuery} ${option}`.trim();

          const updated: QueueProductCardState = {
            ...item,
            filledAttributes: nextFilled,
            missingSlots: remaining,
            composedQuery: updatedQuery,
            readyToSearch: remaining.length === 0,
          };
          if (remaining.length === 0) {
            itemForCompare = updated;
          }
          return updated;
        })
      );

      if (itemForCompare) {
        await fetchComparisonForQueueItem(itemForCompare);
      }
    },
    [fetchComparisonForQueueItem]
  );

  const skipQueueItemSlots = useCallback(
    async (itemId: string) => {
      let target: QueueProductCardState | null = null;
      setProductQueue((prev) =>
        prev.map((item) => {
          if (item.id !== itemId) return item;
          target = { ...item, missingSlots: [], readyToSearch: true };
          return target;
        })
      );
      if (target) {
        await fetchComparisonForQueueItem(target);
      }
    },
    [fetchComparisonForQueueItem]
  );

  const compareQueueItemNow = useCallback(
    async (itemId: string) => {
      const target = productQueue.find((item) => item.id === itemId);
      if (target) {
        await fetchComparisonForQueueItem(target);
      }
    },
    [fetchComparisonForQueueItem, productQueue]
  );

  const removeQueueItem = useCallback((itemId: string) => {
    setProductQueue((prev) => prev.filter((item) => item.id !== itemId));
  }, []);

  const clearQueue = useCallback(() => {
    setProductQueue([]);
  }, []);

  const selectVertical = useCallback((vertical: VerticalId) => {
    setErrorMessage(null);
    setSearchNotice(null);
    setComparison(null);
    setProductQueue([]);
    setIntentResult(null);
    setIsDrilldownCollapsed(false);
    setSelectedCategory(null);
    setSelectedBrand(null);
    setSelectedProductType(null);
    setSelectedModel(null);
    setSelectedVariant(null);
    setFilledSlots({});
    setSkippedSlots([]);
    setActiveVertical((prev) => (prev === vertical ? null : vertical));
  }, []);

  const selectCategory = useCallback((cat: CategoryNode) => {
    setErrorMessage(null);
    setSearchNotice(null);
    setComparison(null);
    setIntentResult(null);
    setIsDrilldownCollapsed(false);
    setSelectedCategory(cat);
    setSelectedBrand(null);
    setSelectedProductType(null);
    setSelectedModel(null);
    setSelectedVariant(null);
    setFilledSlots({});
    setSkippedSlots([]);
  }, []);

  const selectBrandOrItem = useCallback(
    (value: string) => {
      setErrorMessage(null);
      setComparison(null);
      setIntentResult(null);
      setIsDrilldownCollapsed(false);
      setSelectedBrand(value);
      setSelectedProductType(null);
      setSelectedModel(null);
      setSelectedVariant(null);

      if (selectedCategory?.subItems) {
        setSearchNotice(
          `${value} selected — enter quantity (e.g. 500g, 1kg) in the Search bar above or tap Bluff.`
        );
      } else {
        setSearchNotice(null);
      }
    },
    [selectedCategory]
  );

  const selectProductType = useCallback((productType: ProductTypeNode) => {
    setErrorMessage(null);
    setSearchNotice(null);
    setComparison(null);
    setIntentResult(null);
    setIsDrilldownCollapsed(false);
    setSelectedProductType(productType);
    setSelectedModel(null);
    setSelectedVariant(null);
  }, []);

  const selectModel = useCallback((model: ProductModelNode) => {
    setErrorMessage(null);
    setComparison(null);
    setIntentResult(null);
    setIsDrilldownCollapsed(false);
    setSelectedModel(model);
    setSelectedVariant(null);
    setSearchNotice(
      `Picked ${model.label}. Choose a variant below or type any extra preference in the Search bar above.`
    );
  }, []);

  const goBack = useCallback(() => {
    setErrorMessage(null);
    setSearchNotice(null);
    setComparison(null);
    setIsDrilldownCollapsed(false);
    if (intentResult) {
      setIntentResult(null);
      return;
    }
    if (selectedVariant) {
      setSelectedVariant(null);
      return;
    }
    if (selectedModel) {
      setSelectedModel(null);
      return;
    }
    if (selectedProductType) {
      setSelectedProductType(null);
      return;
    }
    if (selectedBrand) {
      setSelectedBrand(null);
      return;
    }
    if (selectedCategory) {
      setSelectedCategory(null);
    }
  }, [intentResult, selectedBrand, selectedCategory, selectedModel, selectedProductType, selectedVariant]);

  const resetDrilldown = useCallback(() => {
    setErrorMessage(null);
    setSearchNotice(null);
    setIsDrilldownCollapsed(false);
    setSelectedCategory(null);
    setSelectedBrand(null);
    setSelectedProductType(null);
    setSelectedModel(null);
    setSelectedVariant(null);
    setFilledSlots({});
    setSkippedSlots([]);
    setIntentResult(null);
    setComparison(null);
    setProductQueue([]);
  }, []);

  const resetToHome = useCallback(() => {
    setSearchText('');
    setSearchNotice(null);
    setActiveVertical(null);
    setIsDrilldownCollapsed(false);
    setSelectedCategory(null);
    setSelectedBrand(null);
    setSelectedProductType(null);
    setSelectedModel(null);
    setSelectedVariant(null);
    setFilledSlots({});
    setSkippedSlots([]);
    setIntentResult(null);
    setComparison(null);
    setProductQueue([]);
    setErrorMessage(null);
  }, []);

  const closeComparison = useCallback(() => {
    setComparison(null);
    setIsDrilldownCollapsed(false);
  }, []);

  const expandDrilldown = useCallback(() => {
    setIsDrilldownCollapsed(false);
  }, []);

  // Remove selectLocationPreset since we don't have predefined cities anymore
  const selectLocationPreset = useCallback(() => {
    // No-op - we don't have predefined cities
  }, []);

  const setCustomPincode = useCallback(async (rawPincode: string) => {
    const digits = rawPincode.replace(/\D/g, '').slice(0, 6);
    if (digits.length === 6) {
      try {
        const newLocation = await getLocationFromPincode(digits);
        setLocation(newLocation);
        setGpsError(null);
        setComparison(null);
        return true;
      } catch (error) {
        // If API fails, still set the pincode
        setLocation({
          id: 'custom',
          city: '',
          pincode: digits,
          lat: 0,
          lon: 0,
        });
        return true;
      }
    }
    return false;
  }, []);

  const detectGpsLocation = useCallback(async (): Promise<boolean> => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setGpsError('Device GPS is not supported in this browser.');
      return false;
    }

    setIsDetectingGps(true);
    setGpsError(null);

    return new Promise<boolean>((resolve) => {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lon = pos.coords.longitude;
          try {
            const resolved = await getLocationFromCoords(lat, lon);
            setLocation(resolved);
            setComparison(null);
            setIsDetectingGps(false);
            resolve(true);
          } catch (error) {
            // Still set coordinates even if city/pincode fetch fails
            setLocation({
              id: 'gps',
              city: '',
              pincode: '',
              lat,
              lon,
            });
            setIsDetectingGps(false);
            resolve(true);
          }
        },
        (err) => {
          setIsDetectingGps(false);
          if (err.code === err.PERMISSION_DENIED) {
            setGpsError('Location permission denied. Please enable GPS in your device settings.');
          } else if (err.code === err.TIMEOUT) {
            setGpsError('GPS signal timeout. Please try again.');
          } else {
            setGpsError('Could not get GPS location. Please try again.');
          }
          resolve(false);
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      );
    });
  }, []);

  const runComparison = useCallback(
    async (
      queryToCompare: string,
      vertical: 'ecom' | 'qcom',
      categoryName?: string,
      brandName?: string,
      attributes?: Record<string, string>,
      queriesList?: string[]
    ) => {
      const cacheKey = `${queryToCompare.toLowerCase()}|${vertical}|${location.pincode}`;
      const cached = comparisonCache.current.get(cacheKey);
      if (cached) {
        setComparison(cached);
        setIsDrilldownCollapsed(true);
        setProductQueue([]);
        scrollToResults();
        return;
      }

      setIsComparing(true);
      setIsDrilldownCollapsed(true);
      setProductQueue([]);
      setErrorMessage(null);
      scrollToResults();
      try {
        const result = await comparePricesApi({
          query: queryToCompare,
          queries: queriesList,
          vertical,
          category: categoryName,
          brand: brandName,
          attributes,
          lat: location.lat,
          lon: location.lon,
          pincode: location.pincode,
        });
        comparisonCache.current.set(cacheKey, result);
        setComparison(result);
        scrollToResults();
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Unable to fetch comparison.');
      } finally {
        setIsComparing(false);
      }
    },
    [location.lat, location.lon, location.pincode, scrollToResults]
  );

  const compareSuggestedProduct = useCallback(
    async (query: string, suggestedVertical?: 'ecom' | 'qcom', queriesList?: string[]) => {
      const targetVertical: 'ecom' | 'qcom' =
        suggestedVertical ?? (activeVertical === 'qcom' ? 'qcom' : 'ecom');
      setSearchText(query);
      setSearchNotice(null);
      setSelectedCategory(null);
      setSelectedBrand(null);
      setSelectedProductType(null);
      setSelectedModel(null);
      setSelectedVariant(null);
      setIntentResult(null);
      setActiveVertical(targetVertical);
      await runComparison(query, targetVertical, undefined, undefined, undefined, queriesList);
    },
    [activeVertical, runComparison]
  );

  const handleBluffSubmit = useCallback(
    async (
      overrideVariant?: string,
      forceSkipSlots = false,
      overrideQueryText?: string,
      overrideVertical?: 'ecom' | 'qcom'
    ) => {
      const activeVariant = overrideVariant ?? selectedVariant;
      const modelLabel = selectedModel?.label ?? '';
      const includeBrand =
        Boolean(selectedBrand) &&
        (!modelLabel || !modelLabel.toLowerCase().startsWith(selectedBrand!.toLowerCase()));

      const effectiveSearch = (overrideQueryText ?? searchText).trim();
      const parts = overrideQueryText
        ? [overrideQueryText.trim()]
        : [
            includeBrand ? selectedBrand : null,
            !selectedModel ? selectedProductType?.label : null,
            selectedModel?.label,
            activeVariant,
            effectiveSearch,
          ].filter(Boolean);

      const combinedQuery = parts.join(' ').trim();
      if (!combinedQuery && !selectedCategory) {
        setErrorMessage('Type a product keyword or pick a category below to Bluff.');
        return;
      }

      const queryText = combinedQuery || selectedCategory?.label || '';
      const verticalParam =
        overrideVertical ??
        (activeVertical === 'ecom' || activeVertical === 'qcom' ? activeVertical : undefined);

      const mergedSlots = {
        ...filledSlots,
        ...(selectedProductType ? { productType: selectedProductType.label } : {}),
        ...(selectedModel ? { model: selectedModel.label } : {}),
        ...(activeVariant ? { variant: activeVariant } : {}),
      };

      const effectiveSkipped = forceSkipSlots
        ? Array.from(new Set([...skippedSlots, 'color', 'variant', 'storage', 'size']))
        : skippedSlots;

      setIsAnalyzing(true);
      setErrorMessage(null);
      setComparison(null);

      try {
        const analysis = await analyzeIntentApi({
          query: queryText,
          vertical: verticalParam,
          category: selectedCategory?.label,
          brand: selectedBrand ?? undefined,
          filledSlots: mergedSlots,
          skippedSlots: effectiveSkipped,
        });

        if (analysis.queryMode === 'chat' && options?.onRedirectToChat) {
          setIsAnalyzing(false);
          options.onRedirectToChat(analysis.chatPrompt || queryText);
          return;
        }

        // Sync tiles to match what strip detected
        syncStripToTiles(analysis);

        if (analysis.queueItems && analysis.queueItems.length > 1) {
          setIsAnalyzing(false);
          await loadQueueItems(analysis.queueItems);
          return;
        }

        setProductQueue([]);
        setIntentResult(analysis);
        setActiveVertical(analysis.detectedVertical);
        syncDrilldownTokensFromIntent(analysis);
        if (analysis.filledAttributes) {
          setFilledSlots((prev) => ({ ...analysis.filledAttributes, ...prev }));
        }

        if (analysis.readyToSearch || analysis.missingSlots.length === 0 || forceSkipSlots) {
          await runComparison(
            analysis.composedQuery,
            analysis.detectedVertical,
            analysis.detectedCategory,
            analysis.detectedBrand || selectedBrand || undefined,
            { ...analysis.filledAttributes, ...mergedSlots },
            analysis.comparisonProducts
          );
        }
      } catch (err) {
        setErrorMessage(err instanceof Error ? err.message : 'Failed to analyze query.');
      } finally {
        setIsAnalyzing(false);
      }
    },
    [
      activeVertical,
      filledSlots,
      loadQueueItems,
      options,
      runComparison,
      searchText,
      selectedBrand,
      selectedCategory,
      selectedModel,
      selectedProductType,
      selectedVariant,
      skippedSlots,
      syncDrilldownTokensFromIntent,
      syncStripToTiles,
    ]
  );

  const selectVariant = useCallback(
    async (variant: string) => {
      setSelectedVariant(variant);
      setSearchNotice(null);
      await handleBluffSubmit(variant);
    },
    [handleBluffSubmit]
  );

  const selectIntentSlotOption = useCallback(
    async (slot: IntentSlot, value: string) => {
      const nextFilled = { ...filledSlots, [slot.key]: value };
      setFilledSlots(nextFilled);

      if (!intentResult) return;

      const remaining = intentResult.missingSlots.filter((s) => s.key !== slot.key);
      const alreadyIncluded = intentResult.composedQuery.toLowerCase().includes(value.toLowerCase());
      const updatedQuery = alreadyIncluded
        ? intentResult.composedQuery
        : `${intentResult.composedQuery} ${value}`.trim();

      setIntentResult({
        ...intentResult,
        missingSlots: remaining,
        composedQuery: updatedQuery,
      });

      if (remaining.length === 0) {
        await runComparison(
          updatedQuery,
          intentResult.detectedVertical,
          intentResult.detectedCategory,
          intentResult.detectedBrand || selectedBrand || undefined,
          nextFilled,
          intentResult.comparisonProducts
        );
      }
    },
    [filledSlots, intentResult, runComparison, selectedBrand]
  );

  const skipIntentSlot = useCallback(
    async (slotKey?: string) => {
      if (!intentResult) return;

      if (!slotKey) {
        const allKeys = intentResult.missingSlots.map((s) => s.key);
        setSkippedSlots((prev) => [...prev, ...allKeys]);
        setIntentResult({ ...intentResult, missingSlots: [], readyToSearch: true });
        await runComparison(
          intentResult.composedQuery,
          intentResult.detectedVertical,
          intentResult.detectedCategory,
          intentResult.detectedBrand || selectedBrand || undefined,
          filledSlots,
          intentResult.comparisonProducts
        );
        return;
      }

      setSkippedSlots((prev) => [...prev, slotKey]);
      const remaining = intentResult.missingSlots.filter((s) => s.key !== slotKey);
      setIntentResult({ ...intentResult, missingSlots: remaining });

      if (remaining.length === 0) {
        await runComparison(
          intentResult.composedQuery,
          intentResult.detectedVertical,
          intentResult.detectedCategory,
          intentResult.detectedBrand || selectedBrand || undefined,
          filledSlots,
          intentResult.comparisonProducts
        );
      }
    },
    [filledSlots, intentResult, runComparison, selectedBrand]
  );

  const removeToken = useCallback((tokenType: 'brand' | 'productType' | 'model' | 'variant' | 'slot', key?: string) => {
    setComparison(null);
    setIntentResult(null);
    setIsDrilldownCollapsed(false);
    if (tokenType === 'brand') {
      setSelectedBrand(null);
      setSelectedProductType(null);
      setSelectedModel(null);
      setSelectedVariant(null);
      return;
    }
    if (tokenType === 'productType') {
      setSelectedProductType(null);
      setSelectedModel(null);
      setSelectedVariant(null);
      return;
    }
    if (tokenType === 'model') {
      setSelectedModel(null);
      setSelectedVariant(null);
      return;
    }
    if (tokenType === 'variant') {
      setSelectedVariant(null);
      return;
    }
    if (tokenType === 'slot' && key) {
      setFilledSlots((prev) => {
        const copy = { ...prev };
        delete copy[key];
        return copy;
      });
    }
  }, []);

  return {
    searchInputRef,
    searchText,
    setSearchText,
    searchNotice,
    setSearchNotice,
    focusSearchStrip,
    location,
    setLocation,
    isDetectingGps,
    gpsError,
    detectGpsLocation,
    selectLocationPreset,
    setCustomPincode,
    activeVertical,
    selectVertical,
    categoriesForVertical,
    productTypesForBrand,
    selectedCategory,
    selectCategory,
    selectedBrand,
    selectBrandOrItem,
    selectedProductType,
    selectProductType,
    selectedModel,
    selectModel,
    selectedVariant,
    selectVariant,
    isDrilldownCollapsed,
    expandDrilldown,
    filledSlots,
    removeToken,
    intentResult,
    comparison,
    closeComparison,
    productQueue,
    loadQueueItems,
    toggleQueueItemExpand,
    selectQueueItemSlot,
    skipQueueItemSlots,
    compareQueueItemNow,
    removeQueueItem,
    clearQueue,
    isAnalyzing,
    isComparing,
    errorMessage,
    goBack,
    resetDrilldown,
    resetToHome,
    handleBluffSubmit: (skipIntent = false, overrideQuery?: string, overrideVertical?: 'ecom' | 'qcom') =>
      handleBluffSubmit(undefined, skipIntent, overrideQuery, overrideVertical),
    compareSuggestedProduct,
    selectIntentSlotOption,
    skipIntentSlot,
    // Basket + compare mode
    compareMode,
    setCompareMode,
    basket,
    addToBasket,
    removeFromBasket,
    clearBasket,
    fetchBasketItemComparison,
    runCrossProductComparison,
    jumpToBrandLevel,
    jumpToModelLevel,
    triggerDrilldownFromChat,
  };
}
