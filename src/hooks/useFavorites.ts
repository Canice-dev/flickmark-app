import { useAuth } from "@clerk/expo";
import { useCallback, useRef, useState } from "react";
import { useFavoriteStore } from "@/store/favoriteStore";

export type FavoriteListing = {
  id: string;
  category: string;
  title: string;
  price: string;
  imageUrls: string[];
  address: string;
  city: string;
  status: "active" | "sold";
  owner?: { displayName: string | null; profileImageUrl?: string | null };
};

export function useFavorites() {
  const { getToken } = useAuth();
  const getTokenRef = useRef(getToken);
  getTokenRef.current = getToken;
  const favoriteIds = useFavoriteStore((state) => state.favoriteIds);
  const setFavoriteIds = useFavoriteStore((state) => state.setFavoriteIds);
  const setFavorite = useFavoriteStore((state) => state.setFavorite);
  const [isLoading, setIsLoading] = useState(false);

  const refreshFavorites = useCallback(async () => {
    setIsLoading(true);
    try {
      const token = await getTokenRef.current();
      if (!token) throw new Error("Sign in to view saved listings");
      const response = await fetch("/api/favorites", {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!response.ok) throw new Error("Unable to load saved listings");
      const data = (await response.json()) as { listings: FavoriteListing[] };
      setFavoriteIds(data.listings.map((listing) => listing.id));
      return data.listings;
    } finally {
      setIsLoading(false);
    }
  }, [setFavoriteIds]);

  const toggleFavorite = useCallback(
    async (listingId: string) => {
      const wasSaved = favoriteIds.includes(listingId);
      const token = await getTokenRef.current();
      if (!token) throw new Error("Sign in to save listings");

      setFavorite(listingId, !wasSaved);
      try {
        const response = await fetch("/api/favorites", {
          method: wasSaved ? "DELETE" : "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ listingId }),
        });
        if (!response.ok) throw new Error("Unable to update saved listings");
      } catch (error) {
        setFavorite(listingId, wasSaved);
        throw error;
      }
      return !wasSaved;
    },
    [favoriteIds, setFavorite],
  );

  return { favoriteIds, isLoading, refreshFavorites, toggleFavorite };
}
