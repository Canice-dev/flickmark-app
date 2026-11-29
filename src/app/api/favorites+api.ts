import {
  addFavorite,
  getAllFavorites,
  removeFavorite,
} from "@/lib/server/db-actions";
import { createClerkClient } from "@clerk/backend";

const clerkSecretKey = process.env.CLERK_SECRET_KEY;
const clerkPublishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;
const listingIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

async function getAuthenticatedUserId(request: Request) {
  if (!clerkSecretKey || !clerkPublishableKey) {
    throw new Response("Favorites server configuration is missing", {
      status: 500,
    });
  }

  const clerk = createClerkClient({
    secretKey: clerkSecretKey,
    publishableKey: clerkPublishableKey,
  });
  const requestState = await clerk.authenticateRequest(request);
  if (!requestState.isAuthenticated) {
    throw new Response("Unauthorized", { status: 401 });
  }

  return requestState.toAuth().userId;
}

function errorResponse(error: unknown) {
  if (error instanceof Response) {
    return Response.json(
      {
        error:
          error.status === 401
            ? "Unauthorized"
            : "Favorites service unavailable",
      },
      { status: error.status },
    );
  }
  return Response.json(
    { error: "Unable to update favorites" },
    { status: 500 },
  );
}

export async function GET(request: Request) {
  try {
    const clerkUserId = await getAuthenticatedUserId(request);
    const listings = await getAllFavorites(clerkUserId);
    return Response.json({ listings });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const clerkUserId = await getAuthenticatedUserId(request);
    let body: { listingId?: unknown };
    try {
      body = await request.json();
    } catch {
      return Response.json(
        { error: "Request body must be valid JSON" },
        { status: 400 },
      );
    }

    if (
      typeof body.listingId !== "string" ||
      !listingIdPattern.test(body.listingId)
    ) {
      return Response.json({ error: "Listing ID is invalid" }, { status: 400 });
    }

    const saved = await addFavorite(clerkUserId, body.listingId);
    if (!saved)
      return Response.json(
        { error: "Listing is unavailable" },
        { status: 404 },
      );
    return Response.json({ saved: true });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const clerkUserId = await getAuthenticatedUserId(request);
    let body: { listingId?: unknown };
    try {
      body = await request.json();
    } catch {
      return Response.json(
        { error: "Request body must be valid JSON" },
        { status: 400 },
      );
    }

    if (
      typeof body.listingId !== "string" ||
      !listingIdPattern.test(body.listingId)
    ) {
      return Response.json({ error: "Listing ID is invalid" }, { status: 400 });
    }

    await removeFavorite(clerkUserId, body.listingId);
    return Response.json({ saved: false });
  } catch (error) {
    return errorResponse(error);
  }
}
