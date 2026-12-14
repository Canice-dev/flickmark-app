import {
  deleteListing,
  isListingOwner,
  markListingAsSold,
} from "@/lib/server/db-actions";
import { createClerkClient } from "@clerk/backend";

const clerkSecretKey = process.env.CLERK_SECRET_KEY;
const clerkPublishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;
const listingIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function getAuthenticatedUserId(request: Request) {
  if (!clerkSecretKey || !clerkPublishableKey) return null;

  const clerk = createClerkClient({
    secretKey: clerkSecretKey,
    publishableKey: clerkPublishableKey,
  });
  const requestState = await clerk.authenticateRequest(request);

  return requestState.isAuthenticated ? requestState.toAuth().userId : null;
}

export async function GET(request: Request, { id }: Record<string, string>) {
  if (!clerkSecretKey || !clerkPublishableKey) {
    return Response.json(
      { error: "Listing server configuration is missing" },
      { status: 500 },
    );
  }
  if (!listingIdPattern.test(id)) {
    return Response.json({ error: "Listing ID is invalid" }, { status: 400 });
  }

  try {
    const userId = await getAuthenticatedUserId(request);
    if (!userId) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const isOwner = await isListingOwner(userId, id);
    return Response.json({ isOwner });
  } catch {
    return Response.json(
      { error: "Unable to verify listing ownership" },
      { status: 500 },
    );
  }
}

export async function PATCH(request: Request, { id }: Record<string, string>) {
  if (!clerkSecretKey || !clerkPublishableKey) {
    return Response.json(
      { error: "Listing server configuration is missing" },
      { status: 500 },
    );
  }
  if (!listingIdPattern.test(id)) {
    return Response.json({ error: "Listing ID is invalid" }, { status: 400 });
  }

  let body: { status?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Request body must be valid JSON" },
      { status: 400 },
    );
  }
  if (body.status !== "sold" && body.status !== "deleted") {
    return Response.json(
      { error: "Listing status is invalid" },
      { status: 400 },
    );
  }

  try {
    const userId = await getAuthenticatedUserId(request);
    if (!userId) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const updatedListing =
      body.status === "sold"
        ? await markListingAsSold(userId, id)
        : await deleteListing(userId, id);
    if (!updatedListing) {
      return Response.json(
        { error: "Listing not found or you do not own it" },
        { status: 404 },
      );
    }

    return Response.json({ listing: updatedListing });
  } catch {
    return Response.json(
      { error: "Unable to update listing" },
      { status: 500 },
    );
  }
}
