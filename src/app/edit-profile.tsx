import { useAuth, useUser } from "@clerk/expo";
import * as Sentry from "@sentry/react-native";
import IconCamera from "@tabler/icons-react-native/IconCamera";
import IconChevronLeft from "@tabler/icons-react-native/IconChevronLeft";
import { Image } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import { useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useColorScheme } from "nativewind";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { getNameParts } from "@/utils/displayName";

export default function EditProfileScreen() {
  const { getToken } = useAuth();
  const { user } = useUser();
  const router = useRouter();
  const { colorScheme } = useColorScheme();
  const initialName = getNameParts(user?.firstName, user?.lastName);
  const [firstName, setFirstName] = useState(initialName.firstName);
  const [lastName, setLastName] = useState(initialName.lastName);
  const [photoUri, setPhotoUri] = useState(user?.imageUrl);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [lastNameError, setLastNameError] = useState("");
  const savedName = getNameParts(user?.firstName, user?.lastName);
  const hasNameChanged =
    firstName.trim() !== savedName.firstName ||
    lastName.trim() !== savedName.lastName;

  useEffect(() => {
    if (!user) return;
    const name = getNameParts(user.firstName, user.lastName);
    setFirstName(name.firstName);
    setLastName(name.lastName);
    setPhotoUri(user.imageUrl);
  }, [user]);

  const syncProfile = async () => {
    const token = await getToken();
    if (!token) throw new Error("Unable to authenticate profile update");

    const response = await fetch("/api/users/sync", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) throw new Error("Unable to sync profile update");
  };

  const handleChangePhoto = async () => {
    if (!user || isUploadingPhoto) return;

    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.85,
        base64: true,
      });
      if (result.canceled || !result.assets[0]) return;

      const selectedAsset = result.assets[0];
      const imageBase64 = selectedAsset.base64;
      if (!imageBase64) {
        Alert.alert(
          "Couldn't read photo",
          "Choose another photo and try again.",
        );
        return;
      }

      const imageDataUrl = `data:image/jpeg;base64,${imageBase64}`;
      const selectedImage = selectedAsset.uri;
      const previousImage = user.imageUrl;
      setPhotoUri(selectedImage);
      setIsUploadingPhoto(true);

      try {
        await user.setProfileImage({ file: imageDataUrl });
        await syncProfile();
      } catch (error) {
        setPhotoUri(previousImage);
        throw error;
      } finally {
        setIsUploadingPhoto(false);
      }
    } catch (error) {
      console.error("Error updating profile photo:", error);
      Sentry.captureException(error, {
        tags: {
          feature: "profile",
          action: "update_photo",
        },
      });
      Alert.alert("Couldn't update photo", "Please try again.");
    }
  };

  const handleSave = async () => {
    if (!user) return;
    const first = firstName.trim();
    const last = lastName.trim();
    if (!first) {
      Alert.alert("First name required", "Enter your first name to continue.");
      return;
    }
    if (!last) {
      setLastNameError("Please enter your last name to continue");
      return;
    }
    if (first.length > 100 || last.length > 100) {
      Alert.alert("Name is too long", "Use 100 characters or fewer per field.");
      return;
    }

    setIsSaving(true);
    try {
      await user.update({ firstName: first, lastName: last });
      await user.updateMetadata({ unsafeMetadata: { displayName: null } });
      await syncProfile();
      router.back();
    } catch (error) {
      console.error("Error updating profile:", error);
      Sentry.captureException(error, {
        tags: {
          feature: "profile",
          action: "save_profile",
        },
      });
      Alert.alert(
        "Couldn't save profile",
        "Please check your details and try again.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  const email = user?.primaryEmailAddress?.emailAddress;

  return (
    <SafeAreaView className="flex-1 bg-background" edges={["top", "bottom"]}>
      <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
      <View className="flex-row items-center px-5 pb-3 pt-2  h-12 justify-center">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          className="absolute left-5 h-12 w-12 items-center justify-center rounded-full bg-surface"
          onPress={() => router.back()}
        >
          <IconChevronLeft
            size={22}
            color={colorScheme === "dark" ? "#EEEEF0" : "#161616"}
          />
        </Pressable>
        <Text className="ml-4 text-xl font-bold text-foreground">
          Edit profile
        </Text>
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerClassName="px-5 pb-10 pt-5"
        showsVerticalScrollIndicator={false}
      >
        <View className="mb-8 items-center">
          <View className="relative h-32 w-32 items-center justify-center">
            {photoUri ? (
              <Image
                source={{ uri: photoUri }}
                contentFit="cover"
                style={{ width: 112, height: 112, borderRadius: 56 }}
              />
            ) : (
              <View className="h-28 w-28 items-center justify-center rounded-full bg-primary-soft">
                <Text className="text-4xl font-semibold text-primary">
                  {firstName.slice(0, 1).toUpperCase() || "?"}
                </Text>
              </View>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Change profile picture"
              disabled={isUploadingPhoto || !user}
              onPress={() => void handleChangePhoto()}
              className="absolute bottom-0 right-0 h-11 w-11 items-center justify-center rounded-full bg-[#1ED760] active:opacity-80 disabled:opacity-60"
            >
              {isUploadingPhoto ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <IconCamera size={21} color="#FFFFFF" />
              )}
            </Pressable>
          </View>
        </View>

        <Text className="mb-2 ml-1 text-sm font-semibold text-foreground">
          First name
        </Text>
        <TextInput
          value={firstName}
          onChangeText={setFirstName}
          autoCapitalize="words"
          autoComplete="given-name"
          placeholder="First name"
          placeholderTextColor={colorScheme === "dark" ? "#858B89" : "#8A918E"}
          maxLength={100}
          returnKeyType="next"
          className="min-h-14 rounded-2xl bg-surface px-4 text-base text-foreground"
        />

        <Text className="mb-2 ml-1 mt-5 text-sm font-semibold text-foreground">
          Last name
        </Text>
        <TextInput
          value={lastName}
          onChangeText={(value) => {
            setLastName(value);
            if (value.trim()) setLastNameError("");
          }}
          accessibilityLabel="Last name, required"
          accessibilityHint={lastNameError || undefined}
          autoCapitalize="words"
          autoComplete="family-name"
          placeholder="Last name"
          placeholderTextColor={colorScheme === "dark" ? "#858B89" : "#8A918E"}
          maxLength={100}
          returnKeyType="done"
          onSubmitEditing={() => void handleSave()}
          className={`min-h-14 rounded-2xl bg-surface px-4 text-base text-foreground ${
            lastNameError ? "border border-danger" : ""
          }`}
        />
        {lastNameError ? (
          <Text
            accessibilityRole="alert"
            className="ml-1 mt-1 text-sm text-danger"
          >
            {lastNameError}
          </Text>
        ) : null}

        <Text className="mb-2 ml-1 mt-5 text-sm font-semibold text-foreground">
          Email address
        </Text>
        <View className="min-h-14 justify-center rounded-2xl bg-surface px-4">
          <Text className="text-base text-muted">
            {email || "No email address"}
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          disabled={isSaving || !user || !hasNameChanged}
          onPress={() => void handleSave()}
          className="mt-8 min-h-14 flex-row items-center justify-center rounded-full bg-primary px-6 active:opacity-80 disabled:opacity-60"
        >
          {isSaving ? (
            <ActivityIndicator
              color={colorScheme === "dark" ? "#111111" : "#FFFFFF"}
            />
          ) : (
            <Text className="text-base font-bold text-background">
              Save changes
            </Text>
          )}
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}
