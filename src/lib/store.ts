"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

import {
  ME,
  MARKET_ITEMS,
  MY_SEEDED_LISTINGS,
  backgroundForImage,
} from "./data/items";
import { NEIGHBORHOODS } from "./data/neighborhoods";
import { deliverySearchEnabled, quoteForDestination, type DeliveryQuote } from "./delivery-address";
import { HOME } from "./geo";
import type { Draft, Item, Order } from "./types";

export { useHydrated } from "./clock";

const COURIERS = [
  "Asha R.",
  "Arjun N.",
  "Deepak Rao",
  "Priya N.",
  "Manu Gowda",
];

/** Courier standby points around Bengaluru, so each order starts somewhere different. */
const COURIER_STARTS = [
  { lat: 12.9629, lng: 77.6387 },
  { lat: 12.9927, lng: 77.6101 },
  { lat: 12.9438, lng: 77.6042 },
  { lat: 12.9847, lng: 77.6186 },
];

type State = {
  savedIds: string[];
  orders: Order[];
  listings: Item[];
  recentSearches: string[];
};

type Actions = {
  toggleSaved: (id: string) => void;
  placeOrder: (item: Item, selection: { fulfillment: "pickup" } | {
    fulfillment: "delivery";
    quote: DeliveryQuote;
  }) => Order | null;
  addListing: (draft: Draft) => Item;
  markSold: (id: string) => void;
  removeListing: (id: string) => void;
  recordSearch: (query: string) => void;
  clearSearches: () => void;
};

export const useStore = create<State & Actions>()(
  persist(
    (set, get) => ({
      savedIds: ["playdate", "pixel-throw-blanket"],
      orders: [],
      listings: MY_SEEDED_LISTINGS,
      recentSearches: [],

      toggleSaved: (id) =>
        set((s) => ({
          savedIds: s.savedIds.includes(id)
            ? s.savedIds.filter((x) => x !== id)
            : [id, ...s.savedIds],
        })),

      placeOrder: (item, selection) => {
        let accepted: DeliveryQuote | null = null;
        if (selection.fulfillment === "delivery") {
          if (!deliverySearchEnabled || selection.quote.itemId !== item.id) return null;
          accepted = quoteForDestination(item, selection.quote.destination);
          if (!accepted || accepted.fee !== selection.quote.fee) return null;
        }
        const fee = accepted?.fee ?? 0;
        const seed = get().orders.length;
        const order: Order = {
          id: `SM-${Math.random().toString(36).toUpperCase().slice(2, 8)}`,
          itemId: item.id,
          fulfillment: selection.fulfillment,
          dropoffAddress: accepted?.destination.label ?? "",
          ...(accepted && {
            destination: {
              ...accepted.destination,
              coordinates: { ...accepted.destination.coordinates },
            },
          }),
          itemPrice: item.price,
          deliveryFee: fee,
          total: item.price + fee,
          courierName: COURIERS[seed % COURIERS.length],
          courierStart: COURIER_STARTS[seed % COURIER_STARTS.length],
          placedAt: Date.now(),
        };
        set((s) => ({ orders: [order, ...s.orders] }));
        return order;
      },

      addListing: (draft) => {
        const spot = NEIGHBORHOODS[draft.neighborhood] ?? HOME;
        const item: Item = {
          id: `mine-${Date.now().toString(36)}`,
          title: draft.title.trim(),
          price: Number(draft.price) || 0,
          category: draft.category,
          condition: draft.condition,
          description: draft.description.trim(),
          images: [draft.image],
          backgroundColor: backgroundForImage(draft.image),
          seller: ME,
          location: {
            lat: spot.lat,
            lng: spot.lng,
            neighborhood: draft.neighborhood.trim() || "Indiranagar",
          },
          size: "medium",
          deliveryAvailable: draft.deliveryAvailable,
          postedAt: new Date().toISOString(),
          status: "active",
        };
        set((s) => ({ listings: [item, ...s.listings] }));
        return item;
      },

      markSold: (id) =>
        set((s) => ({
          listings: s.listings.map((l) =>
            l.id === id ? { ...l, status: "sold" as const } : l,
          ),
        })),

      removeListing: (id) =>
        set((s) => ({ listings: s.listings.filter((l) => l.id !== id) })),

      recordSearch: (query) => {
        const q = query.trim();
        if (!q) return;
        set((s) => ({
          recentSearches: [
            q,
            ...s.recentSearches.filter(
              (x) => x.toLowerCase() !== q.toLowerCase(),
            ),
          ].slice(0, 6),
        }));
      },

      clearSearches: () => set({ recentSearches: [] }),
    }),
    { name: "pickup-bengaluru-v1" },
  ),
);

/** Looks an item up across the seeded market and the user's own listings. */
export function findItem(id: string, listings: Item[]): Item | undefined {
  return (
    MARKET_ITEMS.find((i) => i.id === id) ?? listings.find((i) => i.id === id)
  );
}
