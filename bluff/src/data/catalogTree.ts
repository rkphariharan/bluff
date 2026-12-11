import type {
  CategoryNode,
  ProductTypeNode,
  VerticalDefinition,
} from '../types/bluff';

export const VERTICALS: VerticalDefinition[] = [
  {
    id: 'ecom',
    label: 'Ecom',
    active: true,
    description: 'Compare Amazon, Flipkart, Meesho, Myntra & Croma',
  },
  {
    id: 'qcom',
    label: 'Qcom',
    active: true,
    description: 'Compare Blinkit, Zepto, BigBasket, JioMart & Instamart',
  },
  {
    id: 'food',
    label: 'Food',
    active: true,
    description: 'Compare Swiggy and Zomato restaurants and delivery prices',
  },
  {
    id: 'ride',
    label: 'Ride-Hailing',
    active: true,
    description: 'Compare Ola, Uber and Rapido fares',
  },
  {
    id: 'ticket',
    label: 'Ticket',
    active: false,
    description: 'Coming Soon',
  },
  {
    id: 'news',
    label: 'News',
    active: true,
    description: 'Indian & global news powered by Exa',
  },
  {
    id: 'media',
    label: 'Media',
    active: false,
    description: 'Coming Soon',
  },
];

// ECOM: Category -> Brand -> Product Type (stop here, fetch details from API)
export const ECOM_CATEGORIES: CategoryNode[] = [
  {
    id: 'electronics',
    label: 'Electronics',
    brands: ['Apple', 'Samsung', 'Google', 'OnePlus', 'Dell', 'HP', 'Lenovo', 'Sony', 'Bose', 'JBL', 'Boat', 'Realme', 'Xiaomi', 'Asus', 'Acer'],
  },
  {
    id: 'apparels',
    label: 'Apparels',
    brands: ['Nike', 'Adidas', 'Zara', 'H&M', 'Levis', 'Puma', 'Uniqlo', 'Fabindia', 'Allen Solly', 'Van Heusen', 'Peter England'],
  },
  {
    id: 'home-kitchen',
    label: 'Home & Kitchen',
    brands: ['Philips', 'Prestige', 'LG', 'IFB', 'Bosch', 'Dyson', 'Havells', 'Crompton', 'Milton', 'Bajaj', 'Pigeon'],
  },
  {
    id: 'beauty-care',
    label: 'Beauty & Personal Care',
    brands: ['Minimalist', 'Nykaa', 'LOreal', 'Cetaphil', 'Dot & Key', 'Mamaearth', 'Plum', 'Nivea', 'Neutrogena', 'The Ordinary'],
  },
  {
    id: 'sports-outdoors',
    label: 'Sports & Outdoors',
    brands: ['Decathlon', 'Yonex', 'Nivia', 'Cosco', 'Puma', 'Skechers', 'Asics', 'Wildcraft', 'Garmin', 'Fitbit'],
  },
  {
    id: 'books-media',
    label: 'Books & Media',
    brands: ['Penguin', 'HarperCollins', 'Oxford', 'Bloomsbury', 'Scholastic', 'Arihant'],
  },
  {
    id: 'toys-games',
    label: 'Toys & Games',
    brands: ['LEGO', 'Hasbro', 'Mattel', 'Funskool', 'Hot Wheels', 'PlayStation', 'Nintendo', 'Xbox'],
  },
  {
    id: 'accessories',
    label: 'Accessories & Peripherals',
    // Generic products without specific brands - will fetch from API
    subItems: ['Keyboard', 'Mouse', 'Headphones', 'Earphones', 'Webcam', 'Monitor', 'USB Hub', 'Charger', 'Power Bank', 'Cable'],
  },
];

// QCOM: Category -> Brand (stop here, fetch product details from API)
export const QCOM_CATEGORIES: CategoryNode[] = [
  {
    id: 'dairy-bakery',
    label: 'Dairy & Bakery',
    brands: ['Amul', 'Nandini', 'Mother Dairy', 'Aavin', 'Milky Mist', 'Britannia', 'iD Fresh', 'Epigamia', 'Country Delight'],
  },
  {
    id: 'fruits-veg',
    label: 'Fruits & Vegetables',
    subItems: ['Tomato', 'Onion', 'Potato', 'Banana', 'Apple', 'Coriander', 'Avocado', 'Spinach', 'Lemon', 'Carrot', 'Capsicum'],
  },
  {
    id: 'staples-grocery',
    label: 'Staples & Grocery',
    brands: ['Aashirvaad', 'Fortune', 'Tata Sampann', 'Daawat', 'India Gate', 'Saffola', '24 Mantra', 'Freedom', 'Patanjali'],
  },
  {
    id: 'snacks-beverages',
    label: 'Snacks & Beverages',
    brands: ['Lays', 'Haldirams', 'Coca-Cola', 'Red Bull', 'Nescafe', 'Bru', 'Paper Boat', 'Cadbury', 'Doritos', 'Pepsi'],
  },
  {
    id: 'personal-hygiene',
    label: 'Personal Care',
    brands: ['Dove', 'Dettol', 'Colgate', 'Sensodyne', 'Whisper', 'Pampers', 'Gillette', 'Head & Shoulders', 'Cinthol'],
  },
  {
    id: 'household-cleaning',
    label: 'Household & Cleaning',
    brands: ['Surf Excel', 'Ariel', 'Vim', 'Harpic', 'Lizol', 'Comfort', 'Good Knight', 'Scotch-Brite'],
  },
];

// Simplified product types - only for Ecom brands
// After selecting brand, show product types, then user types or API fetches specific products
const BRAND_PRODUCT_TYPES: Record<string, ProductTypeNode[]> = {
  Apple: [
    { id: 'iphone', label: 'iPhone', models: [] },
    { id: 'ipad', label: 'iPad', models: [] },
    { id: 'macbook', label: 'MacBook', models: [] },
    { id: 'airpods', label: 'AirPods', models: [] },
    { id: 'watch', label: 'Apple Watch', models: [] },
  ],
  Samsung: [
    { id: 'smartphones', label: 'Smartphones', models: [] },
    { id: 'tablets', label: 'Tablets', models: [] },
    { id: 'laptops', label: 'Laptops', models: [] },
    { id: 'tvs', label: 'Smart TVs', models: [] },
    { id: 'audio', label: 'Audio & Buds', models: [] },
    { id: 'wearables', label: 'Smartwatches', models: [] },
  ],
  Google: [
    { id: 'pixel-phones', label: 'Pixel Phones', models: [] },
    { id: 'pixel-watch', label: 'Pixel Watch', models: [] },
    { id: 'pixel-buds', label: 'Pixel Buds', models: [] },
  ],
  OnePlus: [
    { id: 'smartphones', label: 'Smartphones', models: [] },
    { id: 'tablets', label: 'Tablets', models: [] },
    { id: 'audio', label: 'Audio', models: [] },
  ],
  Dell: [
    { id: 'laptops', label: 'Laptops', models: [] },
    { id: 'monitors', label: 'Monitors', models: [] },
  ],
  HP: [
    { id: 'laptops', label: 'Laptops', models: [] },
    { id: 'printers', label: 'Printers', models: [] },
  ],
  Lenovo: [
    { id: 'laptops', label: 'Laptops', models: [] },
    { id: 'tablets', label: 'Tablets', models: [] },
  ],
  Sony: [
    { id: 'headphones', label: 'Headphones', models: [] },
    { id: 'earbuds', label: 'Earbuds', models: [] },
    { id: 'playstation', label: 'PlayStation', models: [] },
    { id: 'tvs', label: 'TVs', models: [] },
  ],
  Bose: [
    { id: 'headphones', label: 'Headphones', models: [] },
    { id: 'earbuds', label: 'Earbuds', models: [] },
    { id: 'speakers', label: 'Speakers', models: [] },
  ],
  Nike: [
    { id: 'shoes', label: 'Shoes', models: [] },
    { id: 'apparel', label: 'Apparel', models: [] },
  ],
  Adidas: [
    { id: 'shoes', label: 'Shoes', models: [] },
    { id: 'apparel', label: 'Apparel', models: [] },
  ],
};

// For brands not in the map, return generic product types based on category
function buildGenericProductTypes(categoryLabel: string, brand: string): ProductTypeNode[] {
  const lower = categoryLabel.toLowerCase();
  
  if (lower.includes('electronics')) {
    return [
      { id: 'smartphones', label: 'Smartphones', models: [] },
      { id: 'laptops', label: 'Laptops', models: [] },
      { id: 'tablets', label: 'Tablets', models: [] },
      { id: 'audio', label: 'Audio', models: [] },
      { id: 'wearables', label: 'Wearables', models: [] },
    ];
  }
  if (lower.includes('apparel')) {
    return [
      { id: 'topwear', label: 'Topwear', models: [] },
      { id: 'bottomwear', label: 'Bottomwear', models: [] },
      { id: 'footwear', label: 'Footwear', models: [] },
    ];
  }
  if (lower.includes('home') || lower.includes('kitchen')) {
    return [
      { id: 'kitchen', label: 'Kitchen Appliances', models: [] },
      { id: 'home', label: 'Home Appliances', models: [] },
    ];
  }
  if (lower.includes('beauty') || lower.includes('care')) {
    return [
      { id: 'skincare', label: 'Skincare', models: [] },
      { id: 'haircare', label: 'Haircare', models: [] },
      { id: 'makeup', label: 'Makeup', models: [] },
    ];
  }
  
  // Default - just show brand products
  return [
    { id: 'products', label: `${brand} Products`, models: [] },
  ];
}

export function getProductTypesForBrand(categoryLabel: string, brand: string): ProductTypeNode[] {
  return BRAND_PRODUCT_TYPES[brand] ?? buildGenericProductTypes(categoryLabel, brand);
}
