import { create } from "zustand";

type FavoriteState = {
  favoriteIds: string[];
  setFavoriteIds: (ids: string[]) => void;
  setFavorite: (id: string, saved: boolean) => void;
};

export const useFavoriteStore = create<FavoriteState>((set) => ({
  favoriteIds: [],
  setFavoriteIds: (favoriteIds) =>
    set((state) => {
      const unchanged =
        state.favoriteIds.length === favoriteIds.length &&
        state.favoriteIds.every((id, index) => id === favoriteIds[index]);
      return unchanged ? state : { favoriteIds };
    }),
  setFavorite: (id, saved) =>
    set((state) => {
      const currentlySaved = state.favoriteIds.includes(id);
      if (currentlySaved === saved) return state;
      return {
        favoriteIds: saved
          ? [...state.favoriteIds, id]
          : state.favoriteIds.filter((favoriteId) => favoriteId !== id),
      };
    }),
}));
