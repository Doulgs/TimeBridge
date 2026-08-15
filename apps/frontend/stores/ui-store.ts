import { create } from "zustand";

export const useUiStore = create<{ navigationOpen: boolean; toggleNavigation: () => void }>(
  (set) => ({
    navigationOpen: true,
    toggleNavigation: () => set((state) => ({ navigationOpen: !state.navigationOpen })),
  }),
);
