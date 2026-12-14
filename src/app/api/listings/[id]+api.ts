import {
  deleteListing,
  getOwnedListingImageUrls,
  isListingOwner,
  markListingAsSold,
  unmarkListingAsSold,
} from "@/lib/server/db-actions";
import { createClerkClient } from "@clerk/backend";

const clerkSecretKey = process.env.CLERK_SECRET_KEY;
const clerkPublishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;
const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
const cloudinaryApiKey = process.env.CLOUDINARY_API_KEY;
const cloudinaryApiSecret = process.env.CLOUDINARY_API_SECRET;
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

function getCloudinaryPublicId(imageUrl: string, clerkUserId: string) {
  if (!cloudName) throw new Error("Cloudinary server configuration is missing");

  const url = new URL(imageUrl);
  const uploadPath = `/${cloudName}/image/upload/`;
  if (
    url.protocol !== "https:" ||
    url.hostname !== "res.cloudinary.com" ||
    !url.pathname.startsWith(uploadPath)
  ) {
    throw new Error("Listing contains an invalid Cloudinary image URL");
  }

  let publicId = decodeURIComponent(url.pathname.slice(uploadPath.length));
  publicId = publicId.replace(/^v\d+\//, "").replace(/\.[^/.]+$/, "");
  if (!publicId.startsWith(`flick-mart/listings/${clerkUserId}/`)) {
    throw new Error("Listing image is outside the owner's Cloudinary folder");
  }

  return publicId;
}

async function deleteCloudinaryImages(publicIds: string[]) {
  if (!cloudName || !cloudinaryApiKey || !cloudinaryApiSecret) {
    throw new Error("Cloudinary server configuration is missing");
  }

  const body = new URLSearchParams();
  for (const publicId of publicIds) body.append("public_ids[]", publicId);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/resources/image/upload`,
    {
      method: "DELETE",
      headers: {
        Authorization: `Basic ${btoa(`${cloudinaryApiKey}:${cloudinaryApiSecret}`)}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    },
  );
  if (!response.ok) throw new Error("Cloudinary image deletion failed");

  const result = (await response.json()) as {
    deleted?: Record<string, string>;
  };
  if (
    !result.deleted ||
    Object.values(result.deleted).some(
      (status) => status !== "deleted" && status !== "not_found",
    )
  ) {
    throw new Error("Cloudinary did not delete every listing image");
  }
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
  if (
    body.status !== "active" &&
    body.status !== "sold" &&
    body.status !== "deleted"
  ) {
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

    if (body.status === "sold" || body.status === "active") {
      const updatedListing =
        body.status === "sold"
          ? await markListingAsSold(userId, id)
          : await unmarkListingAsSold(userId, id);
      if (!updatedListing) {
        return Response.json(
          { error: "Listing not found or you do not own it" },
          { status: 404 },
        );
      }

      return Response.json({ listing: updatedListing });
    }

    const imageUrls = await getOwnedListingImageUrls(userId, id);
    if (!imageUrls) {
      return Response.json(
        { error: "Listing not found or you do not own it" },
        { status: 404 },
      );
    }

    const publicIds = imageUrls.map((imageUrl) =>
      getCloudinaryPublicId(imageUrl, userId),
    );
    await deleteCloudinaryImages(publicIds);

    const deletedListing = await deleteListing(userId, id);
    if (!deletedListing) {
      return Response.json(
        { error: "Cloudinary images were removed, but the listing could not be deleted" },
        { status: 500 },
      );
    }

    return Response.json({ deleted: true });
  } catch {
    return Response.json(
      { error: "Unable to update listing" },
      { status: 500 },
    );
  }
}
