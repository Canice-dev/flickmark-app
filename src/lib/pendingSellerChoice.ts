import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const pendingSellerChoiceKey = "flickmart.pendingSellerChoice";

export async function savePendingSellerChoice(isSeller: boolean) {
  const value = String(isSeller);

  if (Platform.OS === "web") {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(pendingSellerChoiceKey, value);
    }
    return;
  }

  await SecureStore.setItemAsync(pendingSellerChoiceKey, value);
}

export async function getPendingSellerChoice(): Promise<boolean | null> {
  let value: string | null = null;

  if (Platform.OS === "web") {
    if (typeof window !== "undefined") {
      value = window.localStorage.getItem(pendingSellerChoiceKey);
    }
  } else {
    value = await SecureStore.getItemAsync(pendingSellerChoiceKey);
  }

  if (value === "true") return true;
  if (value === "false") return false;
  return null;
}

export async function clearPendingSellerChoice() {
  if (Platform.OS === "web") {
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(pendingSellerChoiceKey);
    }
    return;
  }

  await SecureStore.deleteItemAsync(pendingSellerChoiceKey);
}
