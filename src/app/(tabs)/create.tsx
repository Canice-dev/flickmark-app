import { useTabBarScroll } from "@/hooks/useTabBarScroll";
import { useUserStore } from "@/store/userStore";
import { useAuth } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import * as Sentry from "@sentry/react-native";
import { File } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { Redirect, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useColorScheme } from "nativewind";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const categories = ["Housing", "Electronics", "Fashion", "Other"] as const;

type ListingForm = {
  title: string;
  category: (typeof categories)[number];
  description: string;
  address: string;
  city: string;
  price: string;
  contactPhone: string;
  contactWhatsapp: string;
  latitude: string;
  longitude: string;
};

type UploadSignature = {
  uploadUrl: string;
  apiKey: string;
  timestamp: number;
  signature: string;
  folder: string;
  tags: string;
};

const initialForm: ListingForm = {
  title: "",
  category: "Housing",
  description: "",
  address: "",
  city: "",
  price: "",
  contactPhone: "",
  contactWhatsapp: "",
  latitude: "",
  longitude: "",
};

async function responseError(response: Response, fallback: string) {
  try {
    const body = (await response.json()) as { error?: string };
    return body.error ?? fallback;
  } catch {
    return fallback;
  }
}

export default function CreateScreen() {
  const { onScroll } = useTabBarScroll();
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";
  const isSeller = useUserStore((state) => state.isSeller);
  const isSynced = useUserStore((state) => state.isSynced);
  const [form, setForm] = useState<ListingForm>(initialForm);
  const [photos, setPhotos] = useState<ImagePicker.ImagePickerAsset[]>([]);
  const [isPickingPhotos, setIsPickingPhotos] = useState(false);
  const [pendingPhotoLoads, setPendingPhotoLoads] = useState(0);
  const [detectingLocation, setDetectingLocation] = useState(false);
  const [isPosting, setIsPosting] = useState(false);
  const isLoadingPhotos = isPickingPhotos || pendingPhotoLoads > 0;

  if (!isLoaded || (isSignedIn && !isSynced)) {
    return (
      <SafeAreaView className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator color={isDark ? "#EEEEF0" : "#161616"} />
      </SafeAreaView>
    );
  }

  if (!isSignedIn) {
    return <Redirect href="/" />;
  }

  if (!isSeller) {
    return (
      <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
        <StatusBar style={isDark ? "light" : "dark"} />
        <View className="flex-1 items-center justify-center px-8">
          <View className="h-16 w-16 items-center justify-center rounded-full bg-primary-soft">
            <Ionicons
              name="storefront-outline"
              size={30}
              color={isDark ? "#E8EAEB" : "#1A1A1A"}
            />
          </View>
          <Text className="mt-5 text-center text-xl font-bold text-foreground">
            Only sellers can create listings
          </Text>
          <Text className="mt-2 text-center text-base leading-6 text-muted">
            Switch to a seller account to access the create-listing function.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/become-seller")}
            className="mt-4 rounded-full bg-primary px-6 py-3 active:opacity-80"
          >
            <Text className="text-center text-base font-semibold text-background">
              Become a seller
            </Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  const updateForm = <Key extends keyof ListingForm>(
    field: Key,
    value: ListingForm[Key],
  ) => setForm((current) => ({ ...current, [field]: value }));

  const pickPhotos = async () => {
    const remainingSlots = 6 - photos.length;
    if (remainingSlots === 0) {
      Alert.alert(
        "Photo limit reached",
        "A listing can have up to six photos.",
      );
      return;
    }

    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(
        "Photo access needed",
        "Allow photo access to add listing images.",
      );
      return;
    }

    setIsPickingPhotos(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: true,
        selectionLimit: remainingSlots,
        quality: 0.8,
      });

      if (!result.canceled) {
        const selectedPhotos = result.assets.slice(0, remainingSlots);
        setPendingPhotoLoads(selectedPhotos.length);
        setPhotos((current) => [...current, ...selectedPhotos]);
      }
    } finally {
      setIsPickingPhotos(false);
    }
  };

  const detectLocation = async () => {
    setDetectingLocation(true);
    try {
      const permission = await Location.requestForegroundPermissionsAsync();
      if (permission.status !== "granted") {
        Alert.alert(
          "Location access needed",
          "Allow location access to automatically fill the coordinates.",
        );
        return;
      }

      const currentLocation = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      updateForm("latitude", currentLocation.coords.latitude.toFixed(7));
      updateForm("longitude", currentLocation.coords.longitude.toFixed(7));
    } catch {
      Alert.alert(
        "Location unavailable",
        "Try again or enter the coordinates manually.",
      );
    } finally {
      setDetectingLocation(false);
    }
  };

  const uploadPhoto = async (
    photo: ImagePicker.ImagePickerAsset,
    signature: UploadSignature,
  ) => {
    const uploadBody = new FormData();
    uploadBody.append("file", new File(photo.uri));
    uploadBody.append("api_key", signature.apiKey);
    uploadBody.append("timestamp", String(signature.timestamp));
    uploadBody.append("signature", signature.signature);
    uploadBody.append("folder", signature.folder);
    uploadBody.append("tags", signature.tags);

    const response = await fetch(signature.uploadUrl, {
      method: "POST",
      body: uploadBody,
    });
    if (!response.ok) {
      throw new Error(
        await responseError(response, "Unable to upload a photo"),
      );
    }

    const body = (await response.json()) as { secure_url?: string };
    if (!body.secure_url) {
      throw new Error("Cloudinary did not return an image URL");
    }

    return body.secure_url;
  };

  const postListing = async () => {
    if (photos.length === 0) {
      Alert.alert("Add a photo", "A listing needs at least one photo.");
      return;
    }

    setIsPosting(true);
    try {
      const token = await getToken();
      if (!token) {
        throw new Error("Your session has expired. Please sign in again.");
      }

      const signatureResponse = await fetch("/api/uploads/signature", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!signatureResponse.ok) {
        throw new Error(
          await responseError(
            signatureResponse,
            "Unable to prepare photo uploads",
          ),
        );
      }

      const signature = (await signatureResponse.json()) as UploadSignature;
      const imageUrls = await Promise.all(
        photos.map((photo) => uploadPhoto(photo, signature)),
      );

      const listingResponse = await fetch("/api/listings", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ...form, imageUrls }),
      });
      if (!listingResponse.ok) {
        throw new Error(
          await responseError(listingResponse, "Unable to post your listing"),
        );
      }

      setForm(initialForm);
      setPhotos([]);
      Alert.alert("Listing posted", "Your listing is now live.", [
        { text: "Go to home", onPress: () => router.replace("/") },
      ]);
    } catch (error) {
      Sentry.captureException(error, {
        tags: {
          feature: "listing",
          action: "create",
        },
      });
      Alert.alert(
        "Unable to post listing",
        error instanceof Error ? error.message : "Please try again.",
      );
    } finally {
      setIsPosting(false);
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top"]}>
      <StatusBar style={isDark ? "light" : "dark"} />
      <KeyboardAvoidingView
        behavior={Platform.select({ ios: "padding", default: undefined })}
        className="flex-1"
      >
        <ScrollView
          onScroll={onScroll}
          scrollEventThrottle={16}
          contentContainerClassName="px-5 pb-32 pt-6"
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View className="flex-row items-center justify-between">
            <Text className="text-base font-bold text-foreground">Photos</Text>
            <Text className="px-3 py-1.5 text-base font-semibold text-foreground">
              {photos.length} / 6
            </Text>
          </View>
          <View className="mt-4 flex-row flex-wrap gap-3">
            {photos.map((photo, index) => (
              <View
                key={`${photo.uri}-${index}`}
                style={{ width: "30%", height: 112 }}
                className="overflow-hidden rounded-3xl bg-primary-soft"
              >
                <Image
                  source={{ uri: photo.uri }}
                  className="h-full w-full"
                  onLoadEnd={() =>
                    setPendingPhotoLoads((current) => Math.max(0, current - 1))
                  }
                />
                {index === 0 && (
                  <View className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-1">
                    <Text className="text-[10px] font-semibold text-white">
                      Cover image
                    </Text>
                  </View>
                )}
                <Pressable
                  accessibilityLabel={`Remove photo ${index + 1}`}
                  disabled={pendingPhotoLoads > 0}
                  onPress={() =>
                    setPhotos((current) =>
                      current.filter((_, photoIndex) => photoIndex !== index),
                    )
                  }
                  className="absolute right-2 top-2 h-7 w-7 items-center justify-center rounded-full bg-black/70"
                >
                  <Ionicons name="close" size={16} color="#fff" />
                </Pressable>
              </View>
            ))}
            {(photos.length < 6 || isLoadingPhotos) && (
              <Pressable
                accessibilityLabel={
                  isLoadingPhotos
                    ? "Loading selected photos"
                    : "Add listing photos"
                }
                disabled={isPosting || isLoadingPhotos}
                onPress={() => void pickPhotos()}
                style={{ width: "30%", height: 112 }}
                className={`items-center justify-center rounded-3xl bg-surface ${isPosting || isLoadingPhotos ? "opacity-70" : ""}`}
              >
                {isLoadingPhotos ? (
                  <ActivityIndicator
                    size="small"
                    color={isDark ? "#EEEEF0" : "#161616"}
                  />
                ) : (
                  <Ionicons
                    name="camera-outline"
                    size={21}
                    color={isDark ? "#ffff" : "#191414"}
                  />
                )}
                <Text className="mt-2 text-xs font-semibold text-foreground">
                  Add Photos
                </Text>
              </Pressable>
            )}
          </View>

          <FormTextInput
            label="Title"
            value={form.title}
            onChangeText={(value) => updateForm("title", value)}
            placeholder="Give your listing a clear title"
          />

          <View className="mt-6">
            <Text className="text-base font-bold text-foreground">
              Category
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="mt-3"
            >
              <View className="flex-row gap-3 pr-5">
                {categories.map((category) => {
                  const selected = form.category === category;
                  return (
                    <Pressable
                      key={category}
                      accessibilityRole="button"
                      accessibilityState={{ selected }}
                      onPress={() => updateForm("category", category)}
                      className={`min-h-10 items-center justify-center rounded-full px-5 ${selected ? "bg-[#1ED760]" : "bg-surface"}`}
                    >
                      <Text
                        className={`text-base font-semibold ${selected ? "text-[#111111]" : "text-foreground"}`}
                      >
                        {category}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          </View>

          <FormTextInput
            label="Description"
            value={form.description}
            onChangeText={(value) => updateForm("description", value)}
            placeholder="Describe your property or item..."
            multiline
          />
          <FormTextInput
            label="Address"
            value={form.address}
            onChangeText={(value) => updateForm("address", value)}
            placeholder="Address"
          />
          <FormTextInput
            label="City"
            value={form.city}
            onChangeText={(value) => updateForm("city", value)}
            placeholder="City"
          />
          <FormTextInput
            label="Price"
            value={form.price}
            onChangeText={(value) => updateForm("price", value)}
            placeholder="Price"
            keyboardType="decimal-pad"
          />
          <FormTextInput
            label="Mobile Number"
            value={form.contactPhone}
            onChangeText={(value) => updateForm("contactPhone", value)}
            placeholder="Mobile number"
            keyboardType="phone-pad"
          />
          <FormTextInput
            label="WhatsApp Number"
            value={form.contactWhatsapp}
            onChangeText={(value) => updateForm("contactWhatsapp", value)}
            placeholder="WhatsApp number"
            keyboardType="phone-pad"
          />

          <View className="mb-3 mt-6">
            <View className="flex-row items-center justify-between">
              <Text className="text-base font-bold text-foreground">
                Coordinates
              </Text>
              <Pressable
                disabled={detectingLocation}
                onPress={() => void detectLocation()}
                className="flex-row items-center gap-1 rounded-full bg-primary-soft px-3 py-1.5"
              >
                {detectingLocation ? (
                  <ActivityIndicator
                    size="small"
                    color={isDark ? "#93B4F4" : "#2563EB"}
                  />
                ) : (
                  <Ionicons
                    name="locate-outline"
                    size={16}
                    color={isDark ? "#93B4F4" : "#2563EB"}
                  />
                )}
                <Text
                  className={`text-sm font-bold ${isDark ? "text-[#93B4F4]" : "text-[#2563EB]"}`}
                >
                  {detectingLocation ? "Detecting..." : "Detect location"}
                </Text>
              </Pressable>
            </View>
            <View className="mt-3 flex-row gap-3">
              <TextInput
                value={form.latitude}
                onChangeText={(value) => updateForm("latitude", value)}
                className="flex-1 rounded-2xl border border-border bg-surface px-4 py-4 text-base text-foreground"
                placeholder="Latitude"
                placeholderTextColor={isDark ? "#99999E" : "#808084"}
                keyboardType="numbers-and-punctuation"
              />
              <TextInput
                value={form.longitude}
                onChangeText={(value) => updateForm("longitude", value)}
                className="flex-1 rounded-2xl border border-border bg-surface px-4 py-4 text-base text-foreground"
                placeholder="Longitude"
                placeholderTextColor={isDark ? "#99999E" : "#808084"}
                keyboardType="numbers-and-punctuation"
              />
            </View>
          </View>
          <Pressable
            disabled={isPosting}
            onPress={() => void postListing()}
            className={`min-h-[53px] items-center mt-3 justify-center rounded-full bg-primary ${isPosting ? "opacity-60" : ""}`}
          >
            {isPosting ? (
              <ActivityIndicator color={isDark ? "#080809" : "#F7F7F8"} />
            ) : (
              <Text className="text-[17px] font-semibold tracking-[0.1px] text-background">
                Post listing
              </Text>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function FormTextInput({
  label,
  multiline = false,
  ...inputProps
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  keyboardType?: "decimal-pad" | "phone-pad";
  multiline?: boolean;
}) {
  const { colorScheme } = useColorScheme();
  const isDark = colorScheme === "dark";
  return (
    <View className="mb-3 mt-3">
      <Text className="mb-1.5 text-base font-bold text-foreground">
        {label}
      </Text>
      <TextInput
        {...inputProps}
        multiline={multiline}
        textAlignVertical={multiline ? "top" : "center"}
        placeholderTextColor={isDark ? "#99999E" : "#808084"}
        className={`mt-3 rounded-2xl border border-border bg-surface px-4 py-4 text-base text-foreground shadow-sm shadow-black/5 ${multiline ? "h-28" : ""}`}
      />
    </View>
  );
}
