import { useState } from 'react';
import { MessageSquareText, Send, Star, X, Loader2 } from 'lucide-react';

interface Review {
  id: string;
  productName: string;
  category: string;
  rating: number;
  review: string;
  createdAt: string;
}

interface ReviewerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CATEGORIES = [
  'Electronics',
  'Groceries',
  'Fashion',
  'Home & Kitchen',
  'Beauty & Personal Care',
  'Sports & Fitness',
  'Books',
  'Toys & Games',
  'Services',
  'Other',
];

export function ReviewerModal({ isOpen, onClose }: ReviewerModalProps) {
  const [activeTab, setActiveTab] = useState<'write' | 'browse'>('write');
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState('Electronics');
  const [rating, setRating] = useState(4);
  const [reviewText, setReviewText] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [reviews, setReviews] = useState<Review[]>(() => {
    if (typeof window === 'undefined') return [];
    try {
      const stored = localStorage.getItem('bluff_reviews_v1');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const saveReviews = (newReviews: Review[]) => {
    setReviews(newReviews);
    try {
      localStorage.setItem('bluff_reviews_v1', JSON.stringify(newReviews));
    } catch {
      // ignore
    }
  };

  const handleSubmit = async () => {
    if (!productName.trim() || !reviewText.trim()) return;

    setIsSubmitting(true);
    // Simulate API call
    await new Promise((r) => setTimeout(r, 500));

    const newReview: Review = {
      id: `rev-${Date.now()}`,
      productName: productName.trim(),
      category,
      rating,
      review: reviewText.trim(),
      createdAt: new Date().toISOString(),
    };

    saveReviews([newReview, ...reviews].slice(0, 50));
    setProductName('');
    setReviewText('');
    setRating(4);
    setIsSubmitting(false);
    setActiveTab('browse');
  };

  const deleteReview = (id: string) => {
    saveReviews(reviews.filter((r) => r.id !== id));
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[#00FF00]/40 bg-[#060905] shadow-2xl">
        <div className="sticky top-0 z-10 flex items-center justify-between gap-2 px-5 py-4 border-b border-white/10 bg-[#060905]">
          <div className="flex items-center gap-2">
            <MessageSquareText className="w-5 h-5 text-[#00FF00]" />
            <h2 className="text-lg font-semibold text-slate-100">Reviewer</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/5"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 border-b border-white/10 text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('write')}
            className={`py-3 font-medium border-b-2 transition-colors ${
              activeTab === 'write'
                ? 'border-[#00FF00] text-[#00FF00] bg-[#00FF00]/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Write Review
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('browse')}
            className={`py-3 font-medium border-b-2 transition-colors ${
              activeTab === 'browse'
                ? 'border-[#00FF00] text-[#00FF00] bg-[#00FF00]/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            My Reviews ({reviews.length})
          </button>
        </div>

        <div className="p-5">
          {activeTab === 'write' ? (
            <div className="space-y-4">
              <p className="text-xs text-slate-400">
                Share your honest opinion about any product or service. Agent Bluff can access these reviews!
              </p>

              <div>
                <label className="text-xs text-slate-400 mb-1.5 block">Product / Service Name</label>
                <input
                  type="text"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="e.g. Samsung Galaxy S25, Swiggy delivery, Amul Butter..."
                  className="w-full h-10 rounded-lg border border-white/20 bg-black px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#00FF00] focus:outline-none"
                />
              </div>

              <div>
                <label className="text-xs text-slate-400 mb-1.5 block">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full h-10 rounded-lg border border-white/20 bg-black px-3 text-sm text-slate-100 focus:border-[#00FF00] focus:outline-none"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs text-slate-400 mb-1.5 block">Rating</label>
                <div className="flex gap-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className="p-1"
                    >
                      <Star
                        className={`w-6 h-6 ${
                          star <= rating ? 'text-yellow-400 fill-yellow-400' : 'text-slate-600'
                        }`}
                      />
                    </button>
                  ))}
                  <span className="ml-2 text-sm text-slate-300 self-center">{rating}/5</span>
                </div>
              </div>

              <div>
                <label className="text-xs text-slate-400 mb-1.5 block">Your Review</label>
                <textarea
                  value={reviewText}
                  onChange={(e) => setReviewText(e.target.value)}
                  placeholder="Share your experience, pros, cons, would you recommend it?"
                  rows={4}
                  className="w-full rounded-lg border border-white/20 bg-black px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-[#00FF00] focus:outline-none resize-none"
                />
              </div>

              <button
                type="button"
                onClick={handleSubmit}
                disabled={isSubmitting || !productName.trim() || !reviewText.trim()}
                className="w-full py-3 rounded-xl bg-[#00FF00] text-black font-semibold text-sm hover:bg-[#a3ff1a] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    Submit Review
                  </>
                )}
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {reviews.length === 0 ? (
                <div className="py-10 text-center text-sm text-slate-400">
                  No reviews yet. Share your first opinion!
                </div>
              ) : (
                reviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-xl border border-white/10 bg-black p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-slate-100 truncate">{rev.productName}</p>
                        <p className="text-[11px] text-slate-500">{rev.category}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteReview(rev.id)}
                        className="p-1 text-slate-500 hover:text-red-400 shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex gap-0.5 my-1.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`w-3.5 h-3.5 ${
                            star <= rev.rating ? 'text-yellow-400 fill-yellow-400' : 'text-slate-600'
                          }`}
                        />
                      ))}
                    </div>
                    <p className="text-xs text-slate-300 line-clamp-3">{rev.review}</p>
                    <p className="text-[10px] text-slate-500 mt-2">
                      {new Date(rev.createdAt).toLocaleDateString('en-IN', {
                        dateStyle: 'medium',
                      })}
                    </p>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
