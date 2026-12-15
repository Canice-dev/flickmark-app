import { and, desc, eq, inArray, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "./db/client";
import { analyticsEvents, favorites, listings, reports, users } from "./db/schema";

const listingOwner = alias(users, "listing_owner");
const DAILY_LISTING_LIMIT = 15;
const DAILY_REPORT_LIMIT = 20;
const DAILY_UPLOAD_SIGNATURE_LIMIT = 25;

function getLagosCalendarDate() {
  const dateParts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const datePart = (type: "year" | "month" | "day") =>
    dateParts.find((part) => part.type === type)?.value;
  return `${datePart("year")}-${datePart("month")}-${datePart("day")}`;
}

const visibleListing = () => inArray(listings.status, ["active", "sold"]);

const listingWithOwner = {
  id: listings.id,
  category: listings.category,
  title: listings.title,
  imageUrls: listings.imageUrls,
  description: listings.description,
  price: listings.price,
  address: listings.address,
  city: listings.city,
  latitude: listings.latitude,
  longitude: listings.longitude,
  contactPhone: listings.contactPhone,
  contactWhatsapp: listings.contactWhatsapp,
  status: listings.status,
  createdAt: listings.createdAt,
  updatedAt: listings.updatedAt,
  owner: {
    id: listingOwner.id,
    displayName: listingOwner.displayName,
    profileImageUrl: listingOwner.profileImageUrl,
  },
};

export type CreateListingInput = Pick<
  typeof listings.$inferInsert,
  | "category"
  | "title"
  | "imageUrls"
  | "description"
  | "price"
  | "address"
  | "city"
  | "latitude"
  | "longitude"
  | "contactPhone"
  | "contactWhatsapp"
>;

export type SyncUserInput = {
  clerkUserId: string;
  email: string | null;
  displayName: string | null;
  profileImageUrl: string | null;
  initialIsSeller?: boolean;
};

export type CreateReportInput = {
  reason: string;
  detail: string | null;
};

/**
 * Creates the application profile for a verified Clerk user if it is missing.
 * On an authenticated profile sync, keep Clerk-managed profile fields aligned
 * while preserving other application-owned profile data.
 */
export async function syncUser(input: SyncUserInput) {
  const [createdUser] = await db
    .insert(users)
    .values({
      clerkUserId: input.clerkUserId,
      email: input.email,
      displayName: input.displayName,
      profileImageUrl: input.profileImageUrl,
      isSeller: input.initialIsSeller ?? false,
    })
    .onConflictDoUpdate({
      target: users.clerkUserId,
      set: {
        email: input.email,
        displayName: input.displayName,
        profileImageUrl: input.profileImageUrl,
        ...(input.initialIsSeller === undefined
          ? {}
          : { isSeller: input.initialIsSeller }),
        updatedAt: new Date(),
      },
    })
    .returning();

  if (!createdUser) {
    throw new Error("User sync failed");
  }

  return createdUser;
}

/** Reserves one daily Cloudinary upload-signature request for a user. */
export async function consumeUploadSignature(clerkUserId: string) {
  const quotaDate = getLagosCalendarDate();
  const result = await db.execute<{ id: string }>(sql`
    UPDATE "users"
    SET "upload_signature_date" = ${quotaDate}::date,
        "upload_signature_count" = CASE
          WHEN "upload_signature_date" = ${quotaDate}::date
            THEN "upload_signature_count" + 1
          ELSE 1
        END
    WHERE "clerk_user_id" = ${clerkUserId}
      AND (
        "upload_signature_date" IS DISTINCT FROM ${quotaDate}::date
        OR "upload_signature_count" < ${DAILY_UPLOAD_SIGNATURE_LIMIT}
      )
    RETURNING "id"
  `);

  if (result.rows[0]) return true;

  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.clerkUserId, clerkUserId))
    .limit(1);

  if (!user) throw new Error("User profile was not found");
  return false;
}

/** Permanently deletes a user and all records that reference them with cascade rules. */
export async function deleteUserByClerkId(clerkUserId: string) {
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.clerkUserId, clerkUserId))
    .limit(1);

  if (!user) return null;

  const ownedListings = await db
    .select({ id: listings.id })
    .from(listings)
    .where(eq(listings.ownerId, user.id));

  await db
    .delete(analyticsEvents)
    .where(
      or(
        eq(analyticsEvents.userId, user.id),
        ...(ownedListings.length
          ? [inArray(analyticsEvents.listingId, ownedListings.map(({ id }) => id))]
          : []),
      ),
    );

  const [deletedUser] = await db
    .delete(users)
    .where(eq(users.id, user.id))
    .returning({ id: users.id });

  return deletedUser ?? null;
}

/**
 * Creates a listing for the authenticated Clerk user.
 * Validate the input and obtain the Clerk user ID from the server-side session
 * before calling this action.
 */
export async function createListing(
  clerkUserId: string,
  input: CreateListingInput,
) {
  const [owner] = await db
    .select({ id: users.id, isSeller: users.isSeller })
    .from(users)
    .where(eq(users.clerkUserId, clerkUserId))
    .limit(1);

  if (!owner?.isSeller) {
    throw new Error("Only sellers can create listings");
  }

  const quotaDate = getLagosCalendarDate();

  // Update the per-user quota and insert the listing in one statement. The row
  // update serializes concurrent creates for this seller, and the statement
  // rolls back the counter update if the listing insert fails.
  const result = await db.execute<{ id: string }>(sql`
    WITH quota AS (
      UPDATE "users"
      SET "listing_create_date" = ${quotaDate}::date,
          "listing_create_count" = CASE
            WHEN "listing_create_date" = ${quotaDate}::date
              THEN "listing_create_count" + 1
            ELSE 1
          END
      WHERE "id" = ${owner.id}
        AND (
          "listing_create_date" IS DISTINCT FROM ${quotaDate}::date
          OR "listing_create_count" < ${DAILY_LISTING_LIMIT}
        )
      RETURNING "id"
    )
    INSERT INTO "listings" (
      "owner_id", "category", "title", "image_urls", "description",
      "price", "address", "city", "latitude", "longitude",
      "contact_phone", "contact_whatsapp"
    )
    SELECT
      quota."id", ${input.category}, ${input.title},
      ARRAY(SELECT jsonb_array_elements_text(${JSON.stringify(input.imageUrls)}::jsonb)),
      ${input.description}, ${input.price}, ${input.address}, ${input.city},
      ${input.latitude}, ${input.longitude}, ${input.contactPhone},
      ${input.contactWhatsapp}
    FROM quota
    RETURNING "id"
  `);

  const listingId = result.rows[0]?.id;
  if (!listingId) {
    throw new Error("Daily listing limit reached");
  }

  const [listing] = await db
    .select()
    .from(listings)
    .where(eq(listings.id, listingId))
    .limit(1);

  if (!listing) {
    throw new Error("Listing could not be loaded after creation");
  }

  return listing;
}

async function updateOwnedListingStatus(
  clerkUserId: string,
  listingId: string,
  status: "active" | "sold",
) {
  const [owner] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.clerkUserId, clerkUserId))
    .limit(1);

  if (!owner) {
    throw new Error("User profile was not found");
  }

  const [listing] = await db
    .update(listings)
    .set({ status, updatedAt: new Date() })
    .where(and(eq(listings.id, listingId), eq(listings.ownerId, owner.id)))
    .returning();

  return listing ?? null;
}

/** Returns an owner's listing image URLs for cleanup before permanent deletion. */
export async function getOwnedListingImageUrls(
  clerkUserId: string,
  listingId: string,
) {
  const [owner] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.clerkUserId, clerkUserId))
    .limit(1);

  if (!owner) return null;

  const [listing] = await db
    .select({ imageUrls: listings.imageUrls })
    .from(listings)
    .where(and(eq(listings.id, listingId), eq(listings.ownerId, owner.id)))
    .limit(1);

  return listing?.imageUrls ?? null;
}

/** Checks whether an authenticated user owns a listing. */
export async function isListingOwner(
  clerkUserId: string,
  listingId: string,
) {
  const [owner] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.clerkUserId, clerkUserId))
    .limit(1);

  if (!owner) return false;

  const [listing] = await db
    .select({ id: listings.id })
    .from(listings)
    .where(and(eq(listings.id, listingId), eq(listings.ownerId, owner.id)))
    .limit(1);

  return Boolean(listing);
}

/** Marks an authenticated user's listing as sold. */
export function markListingAsSold(clerkUserId: string, listingId: string) {
  return updateOwnedListingStatus(clerkUserId, listingId, "sold");
}

/** Restores an authenticated user's sold listing to active status. */
export function unmarkListingAsSold(clerkUserId: string, listingId: string) {
  return updateOwnedListingStatus(clerkUserId, listingId, "active");
}

/** Permanently deletes an authenticated user's listing and cascade-linked data. */
export async function deleteListing(clerkUserId: string, listingId: string) {
  const [owner] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.clerkUserId, clerkUserId))
    .limit(1);

  if (!owner) {
    throw new Error("User profile was not found");
  }

  const [listing] = await db
    .delete(listings)
    .where(and(eq(listings.id, listingId), eq(listings.ownerId, owner.id)))
    .returning({ id: listings.id });

  return listing ?? null;
}

/** Returns visible listings for public discovery, newest first. */
export async function getAllListings() {
  return db
    .select(listingWithOwner)
    .from(listings)
    .innerJoin(listingOwner, eq(listings.ownerId, listingOwner.id))
    .where(visibleListing())
    .orderBy(desc(listings.createdAt));
}

/** Returns one visible listing for public display. */
export async function getListingById(listingId: string) {
  const [listing] = await db
    .select(listingWithOwner)
    .from(listings)
    .innerJoin(listingOwner, eq(listings.ownerId, listingOwner.id))
    .where(and(eq(listings.id, listingId), visibleListing()));

  return listing ?? null;
}

/** Checks whether an authenticated user has already reported a listing. */
export async function hasReportedListing(
  clerkUserId: string,
  listingId: string,
) {
  const [report] = await db
    .select({ id: reports.id })
    .from(reports)
    .innerJoin(users, eq(reports.reporterId, users.id))
    .where(and(eq(users.clerkUserId, clerkUserId), eq(reports.listingId, listingId)))
    .limit(1);

  return Boolean(report);
}

/** Stores a report for a visible listing from an authenticated marketplace user. */
export async function createReport(
  clerkUserId: string,
  listingId: string,
  input: CreateReportInput,
) {
  const [reporter] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.clerkUserId, clerkUserId))
    .limit(1);

  if (!reporter) throw new Error("User profile was not found");

  const [listing] = await db
    .select({ id: listings.id, ownerId: listings.ownerId })
    .from(listings)
    .where(and(eq(listings.id, listingId), visibleListing()))
    .limit(1);

  if (!listing) throw new Error("Listing is unavailable");
  if (listing.ownerId === reporter.id) {
    throw new Error("You cannot report your own listing");
  }
  if (await hasReportedListing(clerkUserId, listingId)) {
    throw new Error("Listing already reported");
  }

  const quotaDate = getLagosCalendarDate();
  // Reserve a report slot and insert in one statement. Concurrent submissions
  // serialize on the user's row; failed inserts roll the counter update back.
  const result = await db.execute<{ id: string }>(sql`
    WITH quota AS (
      UPDATE "users"
      SET "report_create_date" = ${quotaDate}::date,
          "report_create_count" = CASE
            WHEN "report_create_date" = ${quotaDate}::date
              THEN "report_create_count" + 1
            ELSE 1
          END
      WHERE "id" = ${reporter.id}
        AND (
          "report_create_date" IS DISTINCT FROM ${quotaDate}::date
          OR "report_create_count" < ${DAILY_REPORT_LIMIT}
        )
      RETURNING "id"
    )
    INSERT INTO "reports" ("reporter_id", "listing_id", "reason", "detail")
    SELECT quota."id", ${listing.id}, ${input.reason}, ${input.detail}
    FROM quota
    RETURNING "id"
  `);

  const report = result.rows[0];

  if (!report) throw new Error("Daily report limit reached");
  return report;
}

/** Returns every listing owned by the authenticated Clerk user. */
export async function getListingsByUser(clerkUserId: string) {
  return db
    .select({ listing: listings, owner: listingOwner })
    .from(listings)
    .innerJoin(listingOwner, eq(listings.ownerId, listingOwner.id))
    .where(eq(listingOwner.clerkUserId, clerkUserId))
    .orderBy(desc(listings.createdAt));
}

/** Returns visible listings saved by the authenticated Clerk user. */
export async function getAllFavorites(clerkUserId: string) {
  return db
    .select({
      ...listingWithOwner,
      favoritedAt: favorites.createdAt,
    })
    .from(favorites)
    .innerJoin(users, eq(favorites.userId, users.id))
    .innerJoin(listings, eq(favorites.listingId, listings.id))
    .innerJoin(listingOwner, eq(listings.ownerId, listingOwner.id))
    .where(and(eq(users.clerkUserId, clerkUserId), visibleListing()))
    .orderBy(desc(favorites.createdAt));
}

/** Saves a visible listing for an authenticated Clerk user. */
export async function addFavorite(clerkUserId: string, listingId: string) {
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.clerkUserId, clerkUserId))
    .limit(1);

  if (!user) throw new Error("User profile was not found");

  const [listing] = await db
    .select({ id: listings.id })
    .from(listings)
    .where(and(eq(listings.id, listingId), visibleListing()))
    .limit(1);

  if (!listing) return false;

  await db
    .insert(favorites)
    .values({ userId: user.id, listingId })
    .onConflictDoNothing();

  return true;
}

/** Removes a saved listing for an authenticated Clerk user. */
export async function removeFavorite(clerkUserId: string, listingId: string) {
  const [user] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.clerkUserId, clerkUserId))
    .limit(1);

  if (!user) throw new Error("User profile was not found");

  await db
    .delete(favorites)
    .where(and(eq(favorites.userId, user.id), eq(favorites.listingId, listingId)));
}
