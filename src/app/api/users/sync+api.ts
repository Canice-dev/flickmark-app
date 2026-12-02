import { createClerkClient } from "@clerk/backend";
import { syncUser } from "@/lib/server/db-actions";
import { getPublicFirstName } from "@/utils/displayName";

const clerkSecretKey = process.env.CLERK_SECRET_KEY;
const clerkPublishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;

export async function POST(request: Request) {
  if (!clerkSecretKey || !clerkPublishableKey) {
    return Response.json(
      { error: "Clerk server configuration is missing" },
      { status: 500 },
    );
  }

  const clerk = createClerkClient({
    secretKey: clerkSecretKey,
    publishableKey: clerkPublishableKey,
  });
  const requestState = await clerk.authenticateRequest(request);

  if (!requestState.isAuthenticated) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { userId } = requestState.toAuth();
  const clerkUser = await clerk.users.getUser(userId);
  let initialIsSeller: boolean | undefined;

  try {
    const body: unknown = await request.json();
    if (
      typeof body === "object" &&
      body !== null &&
      "onboardingIsSeller" in body &&
      typeof body.onboardingIsSeller === "boolean"
    ) {
      initialIsSeller = body.onboardingIsSeller;
    }
  } catch {
    // Profile syncs without onboarding data can have an empty request body.
  }

  const user = await syncUser({
    clerkUserId: userId,
    email: clerkUser.primaryEmailAddress?.emailAddress ?? null,
    displayName: getPublicFirstName(clerkUser.firstName, clerkUser.lastName),
    profileImageUrl: clerkUser.imageUrl ?? null,
    initialIsSeller,
  });

  return Response.json({
    id: user.id,
    isSeller: user.isSeller,
  });
}
