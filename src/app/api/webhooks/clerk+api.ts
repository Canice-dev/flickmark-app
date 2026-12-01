import { verifyWebhook } from "@clerk/backend/webhooks";
import { deleteUserByClerkId, syncUser } from "@/lib/server/db-actions";
import { getPublicFirstName } from "@/utils/displayName";

export async function POST(request: Request) {
  try {
    const event = await verifyWebhook(request);

    if (event.type === "user.created") {
      await syncUser({
        clerkUserId: event.data.id,
        email:
          event.data.email_addresses?.find(
            (address) => address.id === event.data.primary_email_address_id,
          )?.email_address ?? event.data.email_addresses?.[0]?.email_address ?? null,
        displayName: getPublicFirstName(
          event.data.first_name,
          event.data.last_name,
        ),
        profileImageUrl: event.data.image_url ?? null,
      });
    }

    if (event.type === "user.deleted" && event.data.id) {
      await deleteUserByClerkId(event.data.id);
    }

    return new Response(null, { status: 204 });
  } catch {
    return Response.json({ error: "Invalid webhook" }, { status: 400 });
  }
}
