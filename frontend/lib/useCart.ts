"use client";

import { useMemo, useState, useEffect } from "react";
import { Offer } from "./types";

export type CartOffer = Offer & { providerNumber?: number };

export function useCart() {
  const [cart, setCart] = useState<CartOffer[]>([]);
  const [initialized, setInitialized] = useState(false);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem("bluff-cart");
      if (stored) setCart(JSON.parse(stored) as CartOffer[]);
    } catch { /* ignore */ }
    setInitialized(true);
  }, []);

  useEffect(() => {
    if (!initialized) return;
    try {
      window.localStorage.setItem("bluff-cart", JSON.stringify(cart));
    } catch { /* ignore */ }
  }, [cart, initialized]);

  const total = useMemo(() => cart.reduce((sum, item) => sum + item.price, 0), [cart]);

  const cartByProvider = useMemo(() => {
    return cart.reduce<Record<number, CartOffer[]>>((groups, item) => {
      const key = item.providerNumber ?? 0;
      if (!groups[key]) groups[key] = [];
      groups[key].push(item);
      return groups;
    }, {});
  }, [cart]);

  function addToCart(offer: Offer, providerNumber?: number) {
    setCart(prev => [...prev, { ...offer, providerNumber }]);
  }

  function removeFromCart(id: string) {
    setCart(prev => prev.filter(item => item.id !== id));
  }

  function clearCart() {
    setCart([]);
  }

  return { cart, total, cartByProvider, addToCart, removeFromCart, clearCart };
}
