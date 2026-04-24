import random
from app.schemas import Offer, SearchRequest

CATALOG = [
    # E-COM
    {"id": "e1", "appName": "Amazon", "category": "ecom", "providerType": "E-commerce Marketplace", "availability": "In stock", "price": 68999, "originalPrice": 72999, "rating": 4.6, "etaMinutes": 1440, "redirectUrl": "https://www.amazon.in", "tags": ["iphone", "samsung", "laptop", "phone", "mobile", "electronics", "headphones", "tv", "camera"]},
    {"id": "e2", "appName": "Flipkart", "category": "ecom", "providerType": "E-commerce Marketplace", "availability": "In stock", "price": 67990, "originalPrice": 71999, "rating": 4.5, "etaMinutes": 1440, "redirectUrl": "https://www.flipkart.com", "tags": ["iphone", "samsung", "laptop", "phone", "mobile", "electronics", "headphones", "tv"]},
    {"id": "e3", "appName": "Croma", "category": "ecom", "providerType": "Electronics Retail", "availability": "Limited stock", "price": 69499, "originalPrice": 73999, "rating": 4.4, "etaMinutes": 1800, "redirectUrl": "https://www.croma.com", "tags": ["electronics", "laptop", "tv", "camera", "phone"]},
    {"id": "e4", "appName": "Meesho", "category": "ecom", "providerType": "Social Commerce", "availability": "In stock", "price": 65999, "originalPrice": 71000, "rating": 4.2, "etaMinutes": 2880, "redirectUrl": "https://www.meesho.com", "tags": ["fashion", "clothes", "saree", "kurta", "accessories", "home"]},
    {"id": "e5", "appName": "Myntra", "category": "ecom", "providerType": "Fashion Marketplace", "availability": "In stock", "price": 2499, "originalPrice": 3999, "rating": 4.5, "etaMinutes": 1440, "redirectUrl": "https://www.myntra.com", "tags": ["fashion", "clothes", "shoes", "dress", "shirt", "jeans", "kurta"]},
    {"id": "e6", "appName": "Nykaa", "category": "ecom", "providerType": "Beauty Marketplace", "availability": "In stock", "price": 899, "originalPrice": 1200, "rating": 4.4, "etaMinutes": 1440, "redirectUrl": "https://www.nykaa.com", "tags": ["beauty", "skincare", "makeup", "lipstick", "perfume", "grooming"]},
    # QCOM
    {"id": "q1", "appName": "Blinkit", "category": "qcom", "providerType": "Quick Commerce", "availability": "10-min delivery zone", "price": 412, "originalPrice": 465, "rating": 4.5, "etaMinutes": 12, "redirectUrl": "https://blinkit.com", "tags": ["milk", "bread", "eggs", "grocery", "vegetables", "fruits", "snacks", "water", "juice"]},
    {"id": "q2", "appName": "Zepto", "category": "qcom", "providerType": "Quick Commerce", "availability": "Fast lane available", "price": 398, "originalPrice": 450, "rating": 4.2, "etaMinutes": 10, "redirectUrl": "https://www.zeptonow.com", "tags": ["milk", "bread", "eggs", "grocery", "vegetables", "fruits", "snacks"]},
    {"id": "q3", "appName": "Instamart", "category": "qcom", "providerType": "Quick Commerce", "availability": "Express slots open", "price": 425, "originalPrice": 470, "rating": 4.4, "etaMinutes": 14, "redirectUrl": "https://www.swiggy.com/instamart", "tags": ["milk", "bread", "eggs", "grocery", "vegetables", "snacks", "ice cream"]},
    {"id": "q4", "appName": "BigBasket Now", "category": "qcom", "providerType": "Quick Commerce", "availability": "In stock", "price": 430, "originalPrice": 480, "rating": 4.3, "etaMinutes": 20, "redirectUrl": "https://www.bigbasket.com", "tags": ["grocery", "vegetables", "fruits", "dairy", "milk", "organic"]},
    # FOOD
    {"id": "f1", "appName": "Swiggy", "category": "food", "providerType": "Food Delivery", "availability": "45 restaurants open", "price": 279, "originalPrice": 340, "rating": 4.5, "etaMinutes": 28, "redirectUrl": "https://www.swiggy.com", "tags": ["pizza", "biryani", "burger", "chinese", "north indian", "south indian", "pasta", "sushi"]},
    {"id": "f2", "appName": "Zomato", "category": "food", "providerType": "Food Delivery", "availability": "39 restaurants open", "price": 265, "originalPrice": 330, "rating": 4.4, "etaMinutes": 32, "redirectUrl": "https://www.zomato.com", "tags": ["pizza", "biryani", "burger", "chinese", "north indian", "south indian", "pasta", "dessert"]},
    {"id": "f3", "appName": "EatSure", "category": "food", "providerType": "Cloud Kitchen Network", "availability": "12 kitchens serving", "price": 249, "originalPrice": 320, "rating": 4.3, "etaMinutes": 30, "redirectUrl": "https://www.eatsure.com", "tags": ["biryani", "north indian", "chinese", "meals", "thali"]},
    {"id": "f4", "appName": "Dunzo", "category": "food", "providerType": "Hyperlocal Delivery", "availability": "Local restaurants open", "price": 235, "originalPrice": 300, "rating": 4.1, "etaMinutes": 35, "redirectUrl": "https://www.dunzo.com", "tags": ["local", "street food", "south indian", "dosa", "idli"]},
    # TRAVEL
    {"id": "t1", "appName": "MakeMyTrip", "category": "travel", "providerType": "Travel Aggregator", "availability": "Seats available", "price": 5420, "originalPrice": 6100, "rating": 4.4, "etaMinutes": 0, "redirectUrl": "https://www.makemytrip.com", "tags": ["flight", "hotel", "bus", "train", "cab", "holiday", "airport"]},
    {"id": "t2", "appName": "Ixigo", "category": "travel", "providerType": "Travel Aggregator", "availability": "Seats available", "price": 5240, "originalPrice": 5960, "rating": 4.3, "etaMinutes": 0, "redirectUrl": "https://www.ixigo.com", "tags": ["train", "flight", "bus", "irctc", "pnr", "cab"]},
    {"id": "t3", "appName": "Cleartrip", "category": "travel", "providerType": "Travel Aggregator", "availability": "Few seats left", "price": 5360, "originalPrice": 6020, "rating": 4.2, "etaMinutes": 0, "redirectUrl": "https://www.cleartrip.com", "tags": ["flight", "hotel", "activities", "cab"]},
    {"id": "t4", "appName": "Rapido", "category": "travel", "providerType": "Ride Hailing", "availability": "Bikes & autos available", "price": 89, "originalPrice": 120, "rating": 4.3, "etaMinutes": 5, "redirectUrl": "https://www.rapido.bike", "tags": ["bike", "auto", "cab", "local", "airport", "commute"]},
    {"id": "t5", "appName": "Ola", "category": "travel", "providerType": "Ride Hailing", "availability": "Cabs nearby", "price": 220, "originalPrice": 280, "rating": 4.2, "etaMinutes": 7, "redirectUrl": "https://www.olacabs.com", "tags": ["cab", "auto", "bike", "local", "airport", "commute"]},
    {"id": "t6", "appName": "Uber", "category": "travel", "providerType": "Ride Hailing", "availability": "Cabs available", "price": 240, "originalPrice": 290, "rating": 4.4, "etaMinutes": 6, "redirectUrl": "https://www.uber.com/in", "tags": ["cab", "auto", "local", "airport", "commute", "premium"]},
    # TICKET
    {"id": "k1", "appName": "BookMyShow", "category": "ticket", "providerType": "Ticketing", "availability": "Premium seats available", "price": 1250, "originalPrice": 1600, "rating": 4.6, "etaMinutes": 0, "redirectUrl": "https://in.bookmyshow.com", "tags": ["movie", "concert", "ipl", "sports", "event", "comedy", "theatre", "cricket"]},
    {"id": "k2", "appName": "Paytm Insider", "category": "ticket", "providerType": "Ticketing", "availability": "Regular seats available", "price": 1099, "originalPrice": 1500, "rating": 4.4, "etaMinutes": 0, "redirectUrl": "https://insider.in", "tags": ["concert", "event", "comedy", "music", "festival", "workshop"]},
    {"id": "k3", "appName": "District", "category": "ticket", "providerType": "Events Ticketing", "availability": "Last few passes", "price": 990, "originalPrice": 1450, "rating": 4.2, "etaMinutes": 0, "redirectUrl": "https://www.district.in", "tags": ["event", "nightlife", "comedy", "music", "festival", "food festival"]},
    {"id": "k4", "appName": "Kyazoonga", "category": "ticket", "providerType": "Sports Ticketing", "availability": "Available", "price": 850, "originalPrice": 1200, "rating": 4.1, "etaMinutes": 0, "redirectUrl": "https://www.kyazoonga.com", "tags": ["cricket", "ipl", "sports", "football", "kabaddi", "match"]},
]


def _keyword_boost(query: str, item: dict) -> float:
    """Boost score if query keywords match item tags."""
    if not query:
        return 0.0
    q_lower = query.lower()
    words = [w.strip() for w in q_lower.replace(",", " ").split() if len(w.strip()) > 2]
    tags = item.get("tags", [])
    matches = sum(1 for word in words if any(word in tag or tag in word for tag in tags))
    return min(matches * 0.12, 0.36)


def _price_with_jitter(base_price: float, seed: int) -> float:
    """Add small session-level jitter to prices to simulate live data."""
    rng = random.Random(seed)
    delta = rng.randint(-int(base_price * 0.04), int(base_price * 0.04))
    return max(base_price + delta, base_price * 0.85)


def rank_offers(request: SearchRequest) -> list[Offer]:
    items = [item for item in CATALOG if item["category"] == request.category]
    if not items:
        items = CATALOG

    # Use query hash as jitter seed so prices are consistent per query but vary across queries
    query_seed = hash(request.query) % 10000

    prices = [_price_with_jitter(item["price"], query_seed + i) for i, item in enumerate(items)]
    max_price = max(prices) if prices else 1

    ranked = []
    for i, item in enumerate(items):
        live_price = prices[i]
        price_score = 1 - live_price / max_price
        rating_score = item["rating"] / 5
        speed_score = max(0.1, (1 - item["etaMinutes"] / 90)) if item["etaMinutes"] else 0.7
        keyword_boost = _keyword_boost(request.query, item)

        context_boost = 0.0
        if request.userContext.priceSensitive:
            context_boost += price_score * 0.1
        if request.userContext.prefersFastDelivery:
            context_boost += speed_score * 0.1
        if item["appName"] in request.userContext.trustedBrands:
            context_boost += 0.08

        score = price_score * 0.30 + rating_score * 0.30 + speed_score * 0.25 + keyword_boost + context_boost

        # Build human-readable reasons
        reasons = []
        if keyword_boost > 0:
            reasons.append(f"Strong match for '{request.query}'")
        reasons.append(f"{item['providerType']} · {item['availability']}")
        reasons.append(f"★ {item['rating']:.1f} from verified users")
        if item["etaMinutes"]:
            reasons.append(f"Delivered in ~{item['etaMinutes']} mins")
        else:
            reasons.append("Instant booking")
        if request.userContext.priceSensitive and price_score > 0.5:
            reasons.append("Best value for money")
        if item["appName"] in request.userContext.trustedBrands:
            reasons.append("Your preferred platform")

        ranked.append(
            Offer(
                id=item["id"],
                appName=item["appName"],
                title=request.query,
                category=item["category"],
                providerType=item["providerType"],
                availability=item["availability"],
                price=round(live_price, 0),
                originalPrice=item["originalPrice"],
                rating=item["rating"],
                etaMinutes=item["etaMinutes"],
                redirectUrl=item["redirectUrl"],
                reasons=reasons,
                score=round(score, 4),
            )
        )

    ranked.sort(key=lambda x: x.score, reverse=True)
    return ranked
