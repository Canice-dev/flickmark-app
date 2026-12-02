import { useAuth } from "@clerk/expo";
import { useEffect } from "react";
import {
  clearPendingSellerChoice,
  getPendingSellerChoice,
} from "@/lib/pendingSellerChoice";
import { useUserStore } from "@/store/userStore";
import { useFavoriteStore } from "@/store/favoriteStore";

export function useUserSync() {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const setIsSeller = useUserStore((state) => state.setIsSeller);
  const setIsSynced = useUserStore((state) => state.setIsSynced);
  const reset = useUserStore((state) => state.reset);
  const setFavoriteIds = useFavoriteStore((state) => state.setFavoriteIds);

  useEffect(() => {
    if (!isLoaded) {
      return;
    }

    if (!isSignedIn) {
      reset();
      setFavoriteIds([]);
      return;
    }

    setFavoriteIds([]);

    let cancelled = false;

    async function syncCurrentUser() {
      try {
        const token = await getToken();

        if (!token) {
          return;
        }

        const onboardingIsSeller = await getPendingSellerChoice();

        const response = await fetch("/api/users/sync", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body:
            onboardingIsSeller === null
              ? undefined
              : JSON.stringify({ onboardingIsSeller }),
        });

        if (!response.ok) {
          throw new Error("Unable to sync user profile");
        }

        const { isSeller } = (await response.json()) as { isSeller: boolean };

        if (onboardingIsSeller !== null) {
          try {
            await clearPendingSellerChoice();
          } catch {
            // The server has already saved the user's initial role.
          }
        }

        if (!cancelled) {
          setIsSeller(isSeller);
          setIsSynced(true);
        }
      } catch {
        if (!cancelled) {
          setIsSynced(false);
        }
      }
    }

    void syncCurrentUser();

    return () => {
      cancelled = true;
    };
  }, [getToken, isLoaded, isSignedIn, reset, setFavoriteIds, setIsSeller, setIsSynced]);
}
