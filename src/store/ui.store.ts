"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

type UiStore = {
  collapsed: boolean;
  mobileOpen: boolean;
  toggleCollapsed: () => void;
  setMobileOpen: (open: boolean) => void;
};

export const useUiStore = create<UiStore>()(
  persist(
    (set) => ({
      collapsed: false,
      mobileOpen: false,
      toggleCollapsed: () => set((s) => ({ collapsed: !s.collapsed })),
      setMobileOpen: (open) => set({ mobileOpen: open }),
    }),
    {
      name: "sa-ui",
      partialize: (s) => ({ collapsed: s.collapsed }),
    },
  ),
);
