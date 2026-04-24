from app.schemas import Offer, SearchRequest


CATALOG = [
    {"id": "e1", "appName": "Amazon", "category": "ecom", "providerType": "E-commerce Marketplace", "availability": "In stock", "price": 68999, "originalPrice": 72999, "rating": 4.6, "etaMinutes": 1440, "redirectUrl": "https://www.amazon.in"},
    {"id": "e2", "appName": "Flipkart", "category": "ecom", "providerType": "E-commerce Marketplace", "availability": "In stock", "price": 67990, "originalPrice": 71999, "rating": 4.5, "etaMinutes": 1440, "redirectUrl": "https://www.flipkart.com"},
    {"id": "e3", "appName": "Croma", "category": "ecom", "providerType": "Electronics Retail", "availability": "Limited stock", "price": 69499, "originalPrice": 73999, "rating": 4.4, "etaMinutes": 1800, "redirectUrl": "https://www.croma.com"},
    {"id": "q1", "appName": "Blinkit", "category": "qcom", "providerType": "Quick Commerce", "availability": "10-min delivery zone", "price": 412, "originalPrice": 465, "rating": 4.5, "etaMinutes": 12, "redirectUrl": "https://blinkit.com"},
    {"id": "q2", "appName": "Zepto", "category": "qcom", "providerType": "Quick Commerce", "availability": "Fast lane available", "price": 398, "originalPrice": 450, "rating": 4.2, "etaMinutes": 10, "redirectUrl": "https://www.zeptonow.com"},
    {"id": "q3", "appName": "Instamart", "category": "qcom", "providerType": "Quick Commerce", "availability": "Express slots open", "price": 425, "originalPrice": 470, "rating": 4.4, "etaMinutes": 14, "redirectUrl": "https://www.swiggy.com/instamart"},
    {"id": "f1", "appName": "Swiggy", "category": "food", "providerType": "Food Delivery", "availability": "45 restaurants open", "price": 279, "originalPrice": 340, "rating": 4.5, "etaMinutes": 28, "redirectUrl": "https://www.swiggy.com"},
    {"id": "f2", "appName": "Zomato", "category": "food", "providerType": "Food Delivery", "availability": "39 restaurants open", "price": 265, "originalPrice": 330, "rating": 4.4, "etaMinutes": 32, "redirectUrl": "https://www.zomato.com"},
    {"id": "f3", "appName": "EatSure", "category": "food", "providerType": "Cloud Kitchen Network", "availability": "12 kitchens serving", "price": 249, "originalPrice": 320, "rating": 4.3, "etaMinutes": 30, "redirectUrl": "https://www.eatsure.com"},
    {"id": "t1", "appName": "MakeMyTrip", "category": "travel", "providerType": "Travel Aggregator", "availability": "Seats available", "price": 5420, "originalPrice": 6100, "rating": 4.4, "etaMinutes": 0, "redirectUrl": "https://www.makemytrip.com"},
    {"id": "t2", "appName": "Ixigo", "category": "travel", "providerType": "Travel Aggregator", "availability": "Seats available", "price": 5240, "originalPrice": 5960, "rating": 4.3, "etaMinutes": 0, "redirectUrl": "https://www.ixigo.com"},
    {"id": "t3", "appName": "Cleartrip", "category": "travel", "providerType": "Travel Aggregator", "availability": "Few seats left", "price": 5360, "originalPrice": 6020, "rating": 4.2, "etaMinutes": 0, "redirectUrl": "https://www.cleartrip.com"},
    {"id": "k1", "appName": "BookMyShow", "category": "ticket", "providerType": "Ticketing", "availability": "Premium seats available", "price": 1250, "originalPrice": 1600, "rating": 4.6, "etaMinutes": 0, "redirectUrl": "https://in.bookmyshow.com"},
    {"id": "k2", "appName": "Paytm Insider", "category": "ticket", "providerType": "Ticketing", "availability": "Regular seats available", "price": 1099, "originalPrice": 1500, "rating": 4.4, "etaMinutes": 0, "redirectUrl": "https://insider.in"},
    {"id": "k3", "appName": "District", "category": "ticket", "providerType": "Events Ticketing", "availability": "Last few passes", "price": 990, "originalPrice": 1450, "rating": 4.2, "etaMinutes": 0, "redirectUrl": "https://www.district.in"},
]


def rank_offers(request: SearchRequest) -> list[Offer]:
    items = [item for item in CATALOG if item["category"] == request.category]
    if not items:
        items = CATALOG

    max_price = max(item["price"] for item in items)
    ranked = []

    for item in items:
        price_score = 1 - item["price"] / max_price
        rating_score = item["rating"] / 5
        speed_score = max(0.1, (1 - item["etaMinutes"] / 90)) if item["etaMinutes"] else 0.7

        context_boost = 0.0
        if request.userContext.priceSensitive:
            context_boost += price_score * 0.1
        if request.userContext.prefersFastDelivery:
            context_boost += speed_score * 0.1
        if item["appName"] in request.userContext.trustedBrands:
            context_boost += 0.08

        score = price_score * 0.35 + rating_score * 0.35 + speed_score * 0.30 + context_boost

        reasons = [
            f"{item['providerType']} with {item['availability']}",
            f"Strong {item['rating']:.1f} rating from verified users",
            f"Estimated fulfillment in {item['etaMinutes']} minutes" if item["etaMinutes"] else "Instant booking flow",
            "Voice intent mapped to category offers"
            if request.mode == "voice"
            else "Image context mapped to similar offers"
            if request.mode == "image"
            else "Matched against cross-app comparisons",
        ]

        ranked.append(
            Offer(
                id=item["id"],
                appName=item["appName"],
                title=request.query,
                category=item["category"],
                providerType=item["providerType"],
                availability=item["availability"],
                price=item["price"],
                originalPrice=item["originalPrice"],
                rating=item["rating"],
                etaMinutes=item["etaMinutes"],
                redirectUrl=item["redirectUrl"],
                reasons=reasons,
                score=round(score, 4),
            )
        )

    ranked.sort(key=lambda item: item.score, reverse=True)
    return ranked
