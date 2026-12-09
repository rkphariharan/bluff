import { useEffect, useRef, useState, type ChangeEvent, type RefObject } from 'react';
import { Image as ImageIcon, Loader2, MapPin, Mic, Square, X } from 'lucide-react';
import { VERTICALS } from '../../data/catalogTree';
import type { IndianLocationPreset } from '../../data/indianLocations';
import { multimodalSearchApi } from '../../services/api';
import type { VerticalId } from '../../types/bluff';

interface SearchHeroCardProps {
  searchInputRef: RefObject<HTMLInputElement | null>;
  searchText: string;
  onSearchTextChange: (value: string) => void;
  searchNotice: string | null;
  onSetSearchNotice?: (notice: string | null) => void;
  location: IndianLocationPreset;
  onRequestGps: () => Promise<boolean>;
  onApplyPincode: (pincode: string) => boolean;
  activeVertical: VerticalId | null;
  onSelectVertical: (vertical: VerticalId) => void;
  selectedCategoryLabel?: string;
  selectedBrand?: string | null;
  selectedProductTypeLabel?: string;
  selectedModelLabel?: string;
  selectedVariant?: string | null;
  filledSlots: Record<string, string>;
  onRemoveToken: (tokenType: 'brand' | 'productType' | 'model' | 'variant' | 'slot', key?: string) => void;
  onClearSelection: () => void;
  onSubmit: (overrideQuery?: string, overrideVertical?: 'ecom' | 'qcom') => void;
  isBusy: boolean;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function compressImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image format.'));
      img.onload = () => {
        const maxSide = 1024;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(String(reader.result));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function SearchHeroCard({
  searchInputRef,
  searchText,
  onSearchTextChange,
  searchNotice,
  onSetSearchNotice,
  location,
  onRequestGps,
  onApplyPincode,
  activeVertical,
  onSelectVertical,
  selectedCategoryLabel,
  selectedBrand,
  selectedProductTypeLabel,
  selectedModelLabel,
  selectedVariant,
  filledSlots,
  onRemoveToken,
  onClearSelection,
  onSubmit,
  isBusy,
}: SearchHeroCardProps) {
  const [cityInput, setCityInput] = useState(location.city);
  const [isEditingCity, setIsEditingCity] = useState(false);
  const [isEditingPincode, setIsEditingPincode] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isProcessingMedia, setIsProcessingMedia] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    setCityInput(location.city);
  }, [location.city]);

  const stopVoiceCapture = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
    }
    setIsListening(false);
  };

  const handleVoiceClick = async () => {
    if (isListening) {
      stopVoiceCapture();
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.lang = 'en-IN';
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        recognitionRef.current = rec;
        setIsListening(true);
        onSetSearchNotice?.('Listening... say product name(s), e.g. "Amul milk, keyboard, milky mist salted butter 200g".');

        rec.onresult = (event) => {
          const transcript = event.results?.[0]?.[0]?.transcript?.trim() ?? '';
          setIsListening(false);
          recognitionRef.current = null;
          if (transcript) {
            onSearchTextChange(transcript);
            onSetSearchNotice?.(`Heard: "${transcript}" — analyzing...`);
            onSubmit(transcript);
          } else {
            onSetSearchNotice?.('Did not catch any words. Try again or type in the search bar.');
          }
        };

        rec.onerror = () => {
          setIsListening(false);
          recognitionRef.current = null;
          onSetSearchNotice?.('Voice capture blocked or unavailable in preview. Tap "Open in new tab" or type your query.');
        };

        rec.onend = () => {
          setIsListening(false);
          recognitionRef.current = null;
        };

        rec.start();
        return;
      } catch {
        // Fallback to MediaRecorder below
      }
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      onSetSearchNotice?.('Microphone access is not supported in this browser.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaChunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) mediaChunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setIsListening(false);
        const blob = new Blob(mediaChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size === 0) return;

        setIsProcessingMedia(true);
        onSetSearchNotice?.('Transcribing voice search...');
        try {
          const reader = new FileReader();
          const dataUrl = await new Promise<string>((resolve, reject) => {
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(new Error('Audio read failed'));
            reader.readAsDataURL(blob);
          });
          const base64 = dataUrl.split(',')[1] ?? '';
          const result = await multimodalSearchApi({
            mode: 'voice',
            audioBase64: base64,
            audioMimeType: blob.type || 'audio/webm',
          });
          onSearchTextChange(result.recognizedText);
          onSetSearchNotice?.(result.confidenceNote);
          onSubmit(result.recognizedText, result.vertical);
        } catch (err) {
          onSetSearchNotice?.(err instanceof Error ? err.message : 'Unable to transcribe audio.');
        } finally {
          setIsProcessingMedia(false);
        }
      };

      recorder.start();
      setIsListening(true);
      onSetSearchNotice?.('Recording voice... tap Mic again when done.');
    } catch {
      onSetSearchNotice?.('Microphone permission denied. Allow mic permission in browser settings.');
    }
  };

  const handleImageFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsProcessingMedia(true);
    onSetSearchNotice?.('Scanning product image with BLUFF AI...');
    try {
      const imageDataUrl = await compressImageFileToDataUrl(file);
      const result = await multimodalSearchApi({
        mode: 'image',
        imageDataUrl,
      });
      onSearchTextChange(result.recognizedText);
      onSetSearchNotice?.(result.confidenceNote);
      onSubmit(result.recognizedText, result.vertical);
    } catch (err) {
      onSetSearchNotice?.(err instanceof Error ? err.message : 'Could not scan that photo.');
    } finally {
      setIsProcessingMedia(false);
    }
  };

  const slotEntries = Object.entries(filledSlots).filter(
    ([key]) => key !== 'productType' && key !== 'model' && key !== 'variant'
  );
  const hasActiveTokens = Boolean(
    selectedCategoryLabel ||
      selectedBrand ||
      selectedProductTypeLabel ||
      selectedModelLabel ||
      selectedVariant ||
      slotEntries.length > 0
  );

  return (
    <section
      aria-label="Search and category selector"
      className="w-full max-w-5xl mx-auto px-5 py-6 sm:px-8 sm:py-7"
    >
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mb-5">
        <div className="w-full sm:w-auto text-center sm:text-left">
          <h1
            className="text-xl sm:text-2xl font-semibold text-slate-100 tracking-tight"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Don't Juggle, Just <span className="text-[#00FF00]">Bluff</span>
          </h1>
        </div>

        <div className="w-full sm:w-auto flex items-center justify-center sm:justify-end gap-2 text-xs mt-2 sm:mt-0">
          <button
            type="button"
            onClick={async () => {
              if (onSetSearchNotice) onSetSearchNotice('Detecting GPS location...');
              const success = await onRequestGps();
              if (onSetSearchNotice) {
                if (success) {
                  onSetSearchNotice('Location updated from GPS');
                } else {
                  onSetSearchNotice('GPS failed. Enter location manually.');
                }
              }
            }}
            title="Detect GPS location"
            className="h-8 px-2.5 rounded-lg border border-[#00FF00]/30 bg-black text-[#00FF00] hover:bg-[#0d1508] transition-colors inline-flex items-center gap-1.5 shrink-0"
          >
            <MapPin className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">GPS</span>
          </button>
          
          <div className="flex items-center gap-1">
            {isEditingCity ? (
              <input
                type="text"
                value={cityInput}
                onChange={(e) => setCityInput(e.target.value)}
                onBlur={() => {
                  setIsEditingCity(false);
                  if (cityInput.trim() !== location.city && onSetSearchNotice) {
                    onSetSearchNotice(`City set to: ${cityInput.trim()}`);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setIsEditingCity(false);
                    if (cityInput.trim() !== location.city && onSetSearchNotice) {
                      onSetSearchNotice(`City set to: ${cityInput.trim()}`);
                    }
                  }
                }}
                autoFocus
                className="h-8 px-2 rounded-lg border border-[#00FF00]/25 bg-black text-slate-200 focus:outline-none focus:border-[#00FF00] w-24 sm:w-32"
              />
            ) : (
              <button
                type="button"
                onClick={() => setIsEditingCity(true)}
                className="h-8 px-2 rounded-lg border border-[#00FF00]/25 bg-black text-slate-200 hover:border-[#00FF00] transition-colors truncate max-w-[100px] sm:max-w-[120px]"
              >
                {location.city || 'City'}
              </button>
            )}
            
            <span className="text-[#00FF00] mx-1">·</span>
            
            {isEditingPincode ? (
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={location.pincode}
                onChange={(e) => {
                  const cleaned = e.target.value.replace(/\D/g, '').slice(0, 6);
                  if (cleaned.length === 6) {
                    onApplyPincode(cleaned);
                    setIsEditingPincode(false);
                  }
                }}
                onBlur={() => setIsEditingPincode(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    setIsEditingPincode(false);
                  }
                }}
                autoFocus
                className="h-8 px-2 rounded-lg border border-[#00FF00]/25 bg-black text-slate-200 font-mono text-center focus:outline-none focus:border-[#00FF00] w-16 sm:w-20"
              />
            ) : (
              <button
                type="button"
                onClick={() => setIsEditingPincode(true)}
                className="h-8 px-2 rounded-lg border border-[#00FF00]/25 bg-black text-slate-200 font-mono hover:border-[#00FF00] transition-colors w-16 sm:w-20 text-center"
              >
                {location.pincode || 'PIN'}
              </button>
            )}
          </div>
        </div>
      </div>

      {hasActiveTokens && (
        <div className="flex flex-wrap items-center gap-2 mb-3 text-xs">
          {selectedCategoryLabel && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#00FF00]/30 bg-[#0d1508] text-slate-200">
              <span>{selectedCategoryLabel}</span>
            </span>
          )}
          {selectedBrand && (
            <button
              type="button"
              onClick={() => onRemoveToken('brand')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#00FF00]/45 bg-[#0d1508] text-slate-100 hover:border-[#00FF00] transition-colors whitespace-nowrap shrink-0"
            >
              <span>{selectedBrand}</span>
              <X className="w-3 h-3 text-[#00FF00]" />
            </button>
          )}
          {selectedProductTypeLabel && (
            <button
              type="button"
              onClick={() => onRemoveToken('productType')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#00FF00]/45 bg-[#0d1508] text-slate-100 hover:border-[#00FF00] transition-colors whitespace-nowrap shrink-0"
            >
              <span>{selectedProductTypeLabel}</span>
              <X className="w-3 h-3 text-[#00FF00]" />
            </button>
          )}
          {selectedModelLabel && (
            <button
              type="button"
              onClick={() => onRemoveToken('model')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#00FF00]/45 bg-[#0d1508] text-slate-100 hover:border-[#00FF00] transition-colors whitespace-nowrap shrink-0"
            >
              <span>{selectedModelLabel}</span>
              <X className="w-3 h-3 text-[#00FF00]" />
            </button>
          )}
          {selectedVariant && (
            <button
              type="button"
              onClick={() => onRemoveToken('variant')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#00FF00]/45 bg-[#0d1508] text-slate-100 hover:border-[#00FF00] transition-colors whitespace-nowrap shrink-0"
            >
              <span>{selectedVariant}</span>
              <X className="w-3 h-3 text-[#00FF00]" />
            </button>
          )}
          {slotEntries.map(([key, value]) => (
            <button
              key={key}
              type="button"
              onClick={() => onRemoveToken('slot', key)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-[#00FF00]/45 bg-[#0d1508] text-slate-100 hover:border-[#00FF00] transition-colors whitespace-nowrap shrink-0"
            >
              <span>{value}</span>
              <X className="w-3 h-3 text-[#00FF00]" />
            </button>
          ))}
          <button
            type="button"
            onClick={onClearSelection}
            className="ml-auto text-xs text-slate-400 hover:text-[#00FF00] transition-colors whitespace-nowrap shrink-0"
          >
            Clear selection
          </button>
        </div>
      )}

      {searchNotice && (
        <div className="mb-3 rounded-lg border border-[#00FF00]/30 bg-[#0c1606] px-3.5 py-2 text-xs text-slate-200 flex items-center justify-between gap-2">
          <span>{searchNotice}</span>
          <button
            type="button"
            onClick={() => onSetSearchNotice?.(null)}
            aria-label="Dismiss notice"
            className="text-slate-400 hover:text-slate-200 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageFileChange}
        className="hidden"
      />

      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
        }}
        className="flex flex-col sm:flex-row items-stretch gap-3"
      >
        <div className="flex-1 flex items-center gap-2 rounded-xl border border-[#00FF00]/35 bg-black px-4 min-h-[52px] focus-within:border-[#00FF00] transition-colors">
          <input
            ref={searchInputRef}
            type="text"
            value={searchText}
            onChange={(e) => onSearchTextChange(e.target.value)}
            aria-label="Search products across Indian platforms"
            className="w-full bg-transparent text-slate-100 text-sm sm:text-base focus:outline-none"
          />
          <button
            type="button"
            disabled={isProcessingMedia}
            title={isListening ? 'Stop voice search' : 'Voice search'}
            aria-label={isListening ? 'Stop voice search' : 'Voice search'}
            onClick={handleVoiceClick}
            className={`p-2 rounded-lg border transition-colors shrink-0 ${
              isListening
                ? 'border-red-500 bg-red-500/20 text-red-300 animate-pulse'
                : 'border-white/10 text-slate-400 hover:text-[#00FF00] hover:border-[#00FF00]/45'
            }`}
          >
            {isListening ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
          <button
            type="button"
            disabled={isProcessingMedia || isListening}
            title="Search by product photo"
            aria-label="Search by product photo"
            onClick={() => fileInputRef.current?.click()}
            className="p-2 rounded-lg border border-white/10 text-slate-400 hover:text-[#00FF00] hover:border-[#00FF00]/45 transition-colors shrink-0 disabled:opacity-50"
          >
            {isProcessingMedia ? (
              <Loader2 className="w-4 h-4 animate-spin text-[#00FF00]" />
            ) : (
              <ImageIcon className="w-4 h-4" />
            )}
          </button>
        </div>

        <button
          type="submit"
          disabled={isBusy || isProcessingMedia}
          className="min-h-[52px] px-8 rounded-xl bg-[#00FF00] text-black hover:bg-[#a3ff1a] font-semibold text-base transition-colors flex items-center justify-center gap-2 whitespace-nowrap shrink-0 disabled:opacity-60"
        >
          {isBusy || isProcessingMedia ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Bluffing</span>
            </>
          ) : (
            <span>Bluff</span>
          )}
        </button>
      </form>

      <div className="flex flex-wrap items-center gap-2 mt-5" role="tablist" aria-label="Product verticals">
        {VERTICALS.map((v) => {
          const isSelected = activeVertical === v.id;
          return (
            <button
              key={v.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onSelectVertical(v.id)}
              className={`min-h-[38px] px-4 py-1.5 rounded-full border text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                isSelected
                  ? 'border-[#00FF00] bg-[#00FF00] text-black'
                  : v.active
                    ? 'border-[#00FF00]/30 bg-black text-slate-200 hover:border-[#00FF00]/70 hover:bg-[#0d1508]'
                    : 'border-white/10 bg-black text-slate-500 hover:border-white/25 hover:text-slate-300'
              }`}
            >
              {v.label}
            </button>
          );
        })}
      </div>
    </section>
  );
}
