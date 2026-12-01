import { createClerkClient } from "@clerk/backend";
import { deleteUserByClerkId } from "@/lib/server/db-actions";

const clerkSecretKey = process.env.CLERK_SECRET_KEY;
const clerkPublishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;
const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
const cloudinaryApiKey = process.env.CLOUDINARY_API_KEY;
const cloudinaryApiSecret = process.env.CLOUDINARY_API_SECRET;

async function deleteCloudinaryAssets(clerkUserId: string) {
  if (!cloudName || !cloudinaryApiKey || !cloudinaryApiSecret) {
    throw new Error("Cloudinary server configuration is missing");
  }

  const tag = `owner-${clerkUserId}`;
  let nextCursor: string | undefined;

  do {
    const url = new URL(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/resources/image/tags/${encodeURIComponent(tag)}`,
    );
    if (nextCursor) url.searchParams.set("next_cursor", nextCursor);

    const response = await fetch(url, {
      method: "DELETE",
      headers: {
        Authorization: `Basic ${btoa(`${cloudinaryApiKey}:${cloudinaryApiSecret}`)}`,
      },
    });

    if (!response.ok) {
      throw new Error("Cloudinary asset deletion failed");
    }

    const result = (await response.json()) as {
      partial?: boolean;
      next_cursor?: string;
    };
    nextCursor = result.partial ? result.next_cursor : undefined;
    if (result.partial && !nextCursor) {
      throw new Error("Cloudinary returned an incomplete deletion result");
    }
  } while (nextCursor);
}

export async function DELETE(request: Request) {
  if (!clerkSecretKey || !clerkPublishableKey) {
    return Response.json(
      { error: "Account deletion server configuration is missing" },
      { status: 500 },
    );
  }

  try {
    const clerk = createClerkClient({
      secretKey: clerkSecretKey,
      publishableKey: clerkPublishableKey,
    });
    const requestState = await clerk.authenticateRequest(request);

    if (!requestState.isAuthenticated) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { userId } = requestState.toAuth();
    if (!userId) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Remove the user's tagged uploads before deleting identity and database data.
    await deleteCloudinaryAssets(userId);
    await clerk.users.deleteUser(userId);
    await deleteUserByClerkId(userId);

    return Response.json({ deleted: true });
  } catch (error) {
    if (error instanceof Response) {
      return Response.json(
        { error: error.status === 401 ? "Unauthorized" : "Account deletion failed" },
        { status: error.status },
      );
    }
    console.error("Account deletion failed:", error);
    return Response.json({ error: "Account deletion failed" }, { status: 500 });
  }
}
