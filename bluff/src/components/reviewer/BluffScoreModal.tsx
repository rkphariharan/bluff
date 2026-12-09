import { useState } from 'react';
import { MessageSquareText, Search, Filter, Star, X, ThumbsUp, ThumbsDown } from 'lucide-react';

interface Review {
  id: string;
  productName: string;
  category: string;
  brand: string;
  rating: number;
  reviewText: string;
  userName: string;
  date: string;
  helpful: number;
  notHelpful: number;
}

const SAMPLE_REVIEWS: Review[] = [
  {
    id: '1',
    productName: 'iPhone 15 Pro',
    category: 'Smartphones',
    brand: 'Apple',
    rating: 4.5,
    reviewText: 'Great camera and battery life. The titanium finish feels premium.',
    userName: 'TechEnthusiast',
    date: '2024-03-15',
    helpful: 42,
    notHelpful: 3,
  },
  {
    id: '2',
    productName: 'Samsung Galaxy S24',
    category: 'Smartphones',
    brand: 'Samsung',
    rating: 4.0,
    reviewText: 'AI features are useful but battery could be better.',
    userName: 'MobileUser',
    date: '2024-03-14',
    helpful: 28,
    notHelpful: 5,
  },
  {
    id: '3',
    productName: 'OnePlus 12',
    category: 'Smartphones',
    brand: 'OnePlus',
    rating: 4.2,
    reviewText: 'Fast charging is amazing. OxygenOS is clean and smooth.',
    userName: 'SpeedLover',
    date: '2024-03-13',
    helpful: 35,
    notHelpful: 2,
  },
  {
    id: '4',
    productName: 'MacBook Air M3',
    category: 'Laptops',
    brand: 'Apple',
    rating: 4.8,
    reviewText: 'Incredible performance and battery life. Perfect for students.',
    userName: 'StudentPro',
    date: '2024-03-12',
    helpful: 56,
    notHelpful: 1,
  },
  {
    id: '5',
    productName: 'Dell XPS 13',
    category: 'Laptops',
    brand: 'Dell',
    rating: 4.3,
    reviewText: 'Beautiful display and build quality. Good for professionals.',
    userName: 'Designer',
    date: '2024-03-11',
    helpful: 31,
    notHelpful: 4,
  },
  {
    id: '6',
    productName: 'Sony WH-1000XM5',
    category: 'Headphones',
    brand: 'Sony',
    rating: 4.7,
    reviewText: 'Best noise cancellation in the market. Comfortable for long use.',
    userName: 'AudioPhile',
    date: '2024-03-10',
    helpful: 48,
    notHelpful: 2,
  },
  {
    id: '7',
    productName: 'Boat Rockerz 550',
    category: 'Headphones',
    brand: 'Boat',
    rating: 3.8,
    reviewText: 'Good value for money. Bass is punchy but could be more balanced.',
    userName: 'BudgetBuyer',
    date: '2024-03-09',
    helpful: 22,
    notHelpful: 6,
  },
  {
    id: '8',
    productName: 'Amul Butter',
    category: 'Dairy',
    brand: 'Amul',
    rating: 4.5,
    reviewText: 'Fresh and creamy. Perfect for toast and cooking.',
    userName: 'HomeChef',
    date: '2024-03-08',
    helpful: 15,
    notHelpful: 1,
  },
];

const CATEGORIES = ['All', 'Smartphones', 'Laptops', 'Headphones', 'Dairy', 'Electronics', 'Home Appliances'];
const BRANDS = ['All', 'Apple', 'Samsung', 'OnePlus', 'Dell', 'Sony', 'Boat', 'Amul'];

interface BluffScoreModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function BluffScoreModal({ isOpen, onClose }: BluffScoreModalProps) {
  const [reviews, setReviews] = useState<Review[]>(SAMPLE_REVIEWS);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [selectedBrand, setSelectedBrand] = useState('All');
  const [minRating, setMinRating] = useState(0);
  const [activeTab, setActiveTab] = useState<'rate' | 'browse'>('browse');
  
  // New review form state
  const [productName, setProductName] = useState('');
  const [category, setCategory] = useState('');
  const [brand, setBrand] = useState('');
  const [rating, setRating] = useState(0);
  const [reviewText, setReviewText] = useState('');

  const filteredReviews = reviews.filter(review => {
    const matchesSearch = searchQuery === '' || 
      review.productName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      review.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
      review.category.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesCategory = selectedCategory === 'All' || review.category === selectedCategory;
    const matchesBrand = selectedBrand === 'All' || review.brand === selectedBrand;
    const matchesRating = review.rating >= minRating;
    
    return matchesSearch && matchesCategory && matchesBrand && matchesRating;
  });

  const handleSubmitReview = () => {
    if (!productName || !category || !brand || rating === 0 || !reviewText) {
      alert('Please fill all fields');
      return;
    }

    const newReview: Review = {
      id: `review-${Date.now()}`,
      productName,
      category,
      brand,
      rating,
      reviewText,
      userName: 'You',
      date: new Date().toISOString().split('T')[0],
      helpful: 0,
      notHelpful: 0,
    };

    setReviews([newReview, ...reviews]);
    setActiveTab('browse');
    
    // Reset form
    setProductName('');
    setCategory('');
    setBrand('');
    setRating(0);
    setReviewText('');
  };

  const handleHelpful = (id: string) => {
    setReviews(reviews.map(review => 
      review.id === id ? { ...review, helpful: review.helpful + 1 } : review
    ));
  };

  const handleNotHelpful = (id: string) => {
    setReviews(reviews.map(review => 
      review.id === id ? { ...review, notHelpful: review.notHelpful + 1 } : review
    ));
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="BluffScore - Rate & Browse Reviews"
    >
      <div className="w-full max-w-4xl rounded-2xl border border-[#00FF00]/35 bg-[#060905] p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-[#00FF00]/15 border border-[#00FF00]/35 flex items-center justify-center shrink-0">
              <MessageSquareText className="w-5 h-5 text-[#00FF00]" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-100">BluffScore</h2>
              <p className="text-xs text-slate-400">Rate products & browse reviews</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close BluffScore"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-white/5 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-2 gap-2 border-b border-white/10 text-xs mb-6">
          <button
            type="button"
            onClick={() => setActiveTab('browse')}
            className={`py-2 font-medium inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
              activeTab === 'browse'
                ? 'border-[#00FF00] text-[#00FF00]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Search className="w-3.5 h-3.5" />
            <span>Browse Reviews</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rate')}
            className={`py-2 font-medium inline-flex items-center justify-center gap-1.5 border-b-2 transition-colors ${
              activeTab === 'rate'
                ? 'border-[#00FF00] text-[#00FF00]'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Star className="w-3.5 h-3.5" />
            <span>Rate Product</span>
          </button>
        </div>

        {activeTab === 'browse' && (
          <>
            {/* Search and Filters */}
            <div className="mb-6 space-y-4">
              <div className="flex items-center gap-2">
                <div className="flex-1 relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search products, brands, categories..."
                    className="w-full min-h-[40px] pl-10 pr-3 rounded-lg border border-[#00FF00]/30 bg-black text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Filter className="w-4 h-4 text-slate-400" />
                  <select
                    value={selectedCategory}
                    onChange={(e) => setSelectedCategory(e.target.value)}
                    className="min-h-[40px] px-3 rounded-lg border border-[#00FF00]/30 bg-black text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
                  >
                    {CATEGORIES.map(cat => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                  <select
                    value={selectedBrand}
                    onChange={(e) => setSelectedBrand(e.target.value)}
                    className="min-h-[40px] px-3 rounded-lg border border-[#00FF00]/30 bg-black text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
                  >
                    {BRANDS.map(brand => (
                      <option key={brand} value={brand}>{brand}</option>
                    ))}
                  </select>
                  <select
                    value={minRating}
                    onChange={(e) => setMinRating(parseFloat(e.target.value))}
                    className="min-h-[40px] px-3 rounded-lg border border-[#00FF00]/30 bg-black text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
                  >
                    <option value="0">All Ratings</option>
                    <option value="3.5">3.5+ Stars</option>
                    <option value="4.0">4.0+ Stars</option>
                    <option value="4.5">4.5+ Stars</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Reviews Grid */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-slate-400">
                  {filteredReviews.length} review{filteredReviews.length !== 1 ? 's' : ''} found
                </p>
              </div>

              {filteredReviews.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-sm text-slate-400">No reviews found. Try different filters or add a review!</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredReviews.map(review => (
                    <div
                      key={review.id}
                      className="rounded-xl border border-white/10 bg-black p-4 hover:border-[#00FF00]/30 transition-colors"
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <h3 className="text-sm font-medium text-slate-100">{review.productName}</h3>
                          <p className="text-xs text-slate-500">{review.brand} • {review.category}</p>
                        </div>
                        <div className="flex items-center gap-1">
                          <Star className="w-4 h-4 text-yellow-400 fill-current" />
                          <span className="text-sm font-medium text-slate-200">{review.rating}</span>
                          <span className="text-xs text-slate-500">/5</span>
                        </div>
                      </div>
                      
                      <p className="text-sm text-slate-300 mb-3 line-clamp-3">{review.reviewText}</p>
                      
                      <div className="flex items-center justify-between text-xs text-slate-500">
                        <div>
                          <span>By {review.userName}</span>
                          <span className="mx-2">•</span>
                          <span>{review.date}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleHelpful(review.id)}
                            className="flex items-center gap-1 text-slate-400 hover:text-green-400"
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                            <span>{review.helpful}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleNotHelpful(review.id)}
                            className="flex items-center gap-1 text-slate-400 hover:text-red-400"
                          >
                            <ThumbsDown className="w-3.5 h-3.5" />
                            <span>{review.notHelpful}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {activeTab === 'rate' && (
          <div className="space-y-4">
            <h3 className="text-sm font-medium text-slate-200">Rate a Product</h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1">Product Name *</label>
                <input
                  type="text"
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="e.g., iPhone 15 Pro"
                  className="w-full min-h-[40px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
                />
              </div>
              
              <div>
                <label className="block text-xs text-slate-300 mb-1">Category *</label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="e.g., Smartphones"
                  className="w-full min-h-[40px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
                />
              </div>
              
              <div>
                <label className="block text-xs text-slate-300 mb-1">Brand *</label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="e.g., Apple"
                  className="w-full min-h-[40px] rounded-lg border border-[#00FF00]/30 bg-black px-3 text-sm text-slate-100 focus:outline-none focus:border-[#00FF00]"
                />
              </div>
              
              <div>
                <label className="block text-xs text-slate-300 mb-1">Rating *</label>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map(star => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setRating(star)}
                      className={`p-1 ${star <= rating ? 'text-yellow-400' : 'text-slate-600'}`}
                    >
                      <Star className="w-6 h-6 fill-current" />
                    </button>
                  ))}
                  <span className="text-sm text-slate-400 ml-2">{rating}.0/5.0</span>
                </div>
              </div>
            </div>
            
            <div>
              <label className="block text-xs text-slate-300 mb-1">Your Review *</label>
              <textarea
                value={reviewText}
                onChange={(e) => setReviewText(e.target.value)}
                placeholder="Share your honest experience with this product..."
                rows={4}
                className="w-full rounded-lg border border-[#00FF00]/30 bg-black px-3 py-2 text-sm text-slate-100 focus:outline-none focus:border-[#00FF00] resize-none"
              />
            </div>
            
            <div className="flex items-center justify-between pt-4 border-t border-white/10">
              <p className="text-xs text-slate-500">
                Your review will help other Bluff users make better decisions
              </p>
              <button
                type="button"
                onClick={handleSubmitReview}
                className="min-h-[40px] px-6 rounded-lg bg-[#00FF00] text-black text-sm font-semibold hover:bg-[#a3ff1a] transition-colors"
              >
                Submit Review
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
