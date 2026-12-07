import { useSSO } from "@clerk/expo";
import * as Sentry from "@sentry/react-native";
import * as AuthSession from "expo-auth-session";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";

const useSocialAuth = () => {
  const [loadingStrategy, setLoadingStrategy] = useState<string | null>(null);
  const { startSSOFlow } = useSSO();
  const router = useRouter();

  const handleSocialAuth = async (strategy: "oauth_google" | "oauth_apple") => {
    if (loadingStrategy) return; //guard against concurrent flows
    setLoadingStrategy(strategy);

    try {
      const { createdSessionId, setActive, signUp } = await startSSOFlow({
        strategy,
        // Use three slashes so `oauth-callback` is interpreted as a path, not
        // as the host portion of a custom-scheme URL by Expo Router.
        redirectUrl: AuthSession.makeRedirectUri({
          scheme: "flickmartapp",
          path: "/oauth-callback",
          isTripleSlashed: true,
        }),
      });

      if (!createdSessionId || !setActive) {
        Alert.alert("Sign in or Sign up did not complete. Please try again.");
        return;
      }

      const isNewUser = Boolean(signUp?.createdUserId);

      await setActive({
        session: createdSessionId,
        navigate: ({ session }) => {
          if (session?.currentTask) {
            console.log(session.currentTask);
            return;
          }

          router.replace(
            isNewUser ? "/(onboarding)/seller-choice" : "/(tabs)",
          );
        },
      });
    } catch (error) {
      console.error("Social authentication failed:", error);
      Sentry.captureException(error, {
        tags: {
          auth_flow: "social",
          auth_provider: strategy,
        },
      });
      const message =
        error instanceof Error
          ? error.message
          : "Please check your connection and try again.";
      Alert.alert("Unable to continue with Apple or Google", message);
    } finally {
      setLoadingStrategy(null);
    }
  };
  return { handleSocialAuth, loadingStrategy };
};

export default useSocialAuth;
