import { createReport, hasReportedListing } from "@/lib/server/db-actions";
import { createClerkClient } from "@clerk/backend";

const clerkSecretKey = process.env.CLERK_SECRET_KEY;
const clerkPublishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;
const listingIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const reportReasons = [
  "It’s inaccurate or incorrect",
  "It’s not a real item",
  "It’s a scam",
  "It’s offensive",
  "It’s something else",
] as const;

export async function GET(request: Request) {
  if (!clerkSecretKey || !clerkPublishableKey) {
    return Response.json(
      { error: "Reports server configuration is missing" },
      { status: 500 },
    );
  }

  const listingId = new URL(request.url).searchParams.get("listingId");
  if (!listingId || !listingIdPattern.test(listingId)) {
    return Response.json({ error: "Listing ID is invalid" }, { status: 400 });
  }

  const clerk = createClerkClient({
    secretKey: clerkSecretKey,
    publishableKey: clerkPublishableKey,
  });
  const requestState = await clerk.authenticateRequest(request);
  if (!requestState.isAuthenticated) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { userId } = requestState.toAuth();
    const reported = await hasReportedListing(userId, listingId);
    return Response.json({ reported });
  } catch {
    return Response.json({ error: "Unable to load report status" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!clerkSecretKey || !clerkPublishableKey) {
    return Response.json(
      { error: "Reports server configuration is missing" },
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

  let body: {
    listingId?: unknown;
    reason?: unknown;
    detail?: unknown;
  };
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
  if (
    typeof body.reason !== "string" ||
    !reportReasons.includes(body.reason as (typeof reportReasons)[number])
  ) {
    return Response.json(
      { error: "Choose a valid report reason" },
      { status: 400 },
    );
  }

  let detail: string | null = null;
  if (body.detail !== undefined && body.detail !== null) {
    if (typeof body.detail !== "string" || body.detail.length > 1_000) {
      return Response.json(
        { error: "Report details must be 1,000 characters or fewer" },
        { status: 400 },
      );
    }
    detail = body.detail.trim() || null;
  }
  if (
    body.reason === "It’s something else" &&
    (!detail || detail.length < 10)
  ) {
    return Response.json(
      { error: "Please add at least 10 characters of detail" },
      { status: 400 },
    );
  }

  if (body.reason === reportReasons[2] && (!detail || detail.length < 10)) {
    return Response.json(
      { error: "Please add at least 10 characters of detail for a scam report" },
      { status: 400 },
    );
  }

  try {
    const { userId } = requestState.toAuth();
    const report = await createReport(userId, body.listingId, {
      reason: body.reason,
      detail,
    });
    return Response.json({ report }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unable to save report";
    if (message === "Daily report limit reached") {
      return Response.json(
        {
          error:
            "You’ve reached your limit of 20 reports today. Try again tomorrow.",
        },
        { status: 429 },
      );
    }
    if (message === "Listing is unavailable") {
      return Response.json({ error: message }, { status: 404 });
    }
    if (message === "You cannot report your own listing") {
      return Response.json({ error: message }, { status: 403 });
    }
    if (message === "Listing already reported") {
      return Response.json({ error: message }, { status: 409 });
    }
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23505"
    ) {
      return Response.json(
        { error: "Listing already reported" },
        { status: 409 },
      );
    }
    if (message === "User profile was not found") {
      return Response.json({ error: message }, { status: 403 });
    }
    return Response.json({ error: "Unable to save report" }, { status: 500 });
  }
}
