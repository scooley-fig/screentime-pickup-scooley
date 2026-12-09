"use client";

import { create } from "zustand";
import type { Destination } from "./delivery-address";

// Session memory only. A full reload clears the selection and the browse draft.
export const useDeliverySelection = create<{
  destination: Destination | null;
  browseQuery: string;
}>()(
  () => ({ destination: null, browseQuery: "" }),
);
