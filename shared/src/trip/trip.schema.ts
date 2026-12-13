import { idSchema } from '../common/primitives.schema';
import { tripTagNameSchema } from '../tag/trip-tag.schema';

import { z } from 'zod';

/**
 * Trip API contract — single source of truth for the /api/trips aggregate-root
 * endpoints (list/create/get/update/delete a trip, cover upload, copy, members,
 * offline bundle, ICS export).
 *
 * The aggregate root shares its path with the trip sub-domains (days, places,
 * collab, files, ...), so in the strangler it uses EXACT prefixes (`/api/trips|`,
 * `/api/trips/:tripId|`) plus the specific sub-route prefixes — never a broad
 * `/api/trips`, which would swallow not-yet-migrated nested mounts. The legacy
 * route (server/src/routes/trips.ts) wraps tripService and does per-field
 * permission checks + audit logging. Trip rows are wide, so responses stay open.
 */

/**
 * The most days a trip can have, whether from its date range or from the
 * `day_count` of a dateless trip. A range longer than this is refused rather
 * than cut short: a trip whose end date lies past its last day is exactly the
 * kind of half-state #2403 reported, and a mistyped year is easier to spot as
 * an error than as a few hundred empty days. Three digits keep every day badge
 * in the planner intact.
 */
export const MAX_TRIP_DAYS = 999;

/** Calendar days in an inclusive YYYY-MM-DD range, counted the same way on both sides of the wire. */
export function tripSpanDays(startDate: string, endDate: string): number {
  const utcDay = (date: string) => {
    const [y = Number.NaN, m = Number.NaN, d = Number.NaN] = date.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.floor((utcDay(endDate) - utcDay(startDate)) / 86400000) + 1;
}

/**
 * How a trip keeps its costs (#1714): `split` tracks who paid and who shares
 * each expense and settles up between the travellers, `totals` keeps only what
 * the trip costs. Who paid and the shares stay stored either way; `totals` only
 * leaves them out of Costs. Trips start out as `split`.
 */
export const TRIP_COSTS_MODES = ['split', 'totals'] as const;
export const tripCostsModeSchema = z.enum(TRIP_COSTS_MODES);
export type TripCostsMode = z.infer<typeof tripCostsModeSchema>;

export const MAX_TRIP_TAGS = 20;

export function tripTagKey(tag: string): string {
  return tag.trim().normalize('NFC').toLowerCase();
}

export function uniqueTripTags(tags: readonly string[]): string[] {
  const byKey = new Map<string, string>();
  for (const tag of tags) {
    const key = tripTagKey(tag);
    if (key && !byKey.has(key)) byKey.set(key, tag.trim());
  }
  return [...byKey.values()];
}

export const tripTagNamesSchema = z.array(tripTagNameSchema).max(MAX_TRIP_TAGS);

/**
 * Trip entity as returned by the trip list / get / create / update endpoints
 * (server/src/services/tripService.ts -> TRIP_SELECT). Columns of the `trips`
 * table plus the computed list fields (day_count, place_count, is_owner as 0/1,
 * owner_username, shared_count). `is_archived` is the raw SQLite INTEGER.
 */
/**
 * The link to a trip's photo album kept elsewhere (`trips.album_url`). Only http(s) is
 * accepted: the dashboard renders it as an `href`, and a `javascript:` or `data:` URL there
 * would run script. Bounded like the other stored URLs.
 */
export const tripAlbumUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .refine(
    (value) => {
      try {
        const { protocol } = new URL(value);
        return protocol === 'https:' || protocol === 'http:';
      } catch {
        return false;
      }
    },
    { message: 'Invalid album link' },
  );

/**
 * Where a cropped cover stays in view (`trips.cover_position`): a CSS `object-position` of two
 * percentages, `x% y%`, each 0 to 100. Nothing else is accepted, as it lands in a style attribute.
 */
export const tripCoverPositionSchema = z
  .string()
  .regex(/^(?:100|[1-9]?\d)% (?:100|[1-9]?\d)%$/, 'Invalid cover position');

export const tripSchema = z.object({
  id: z.number(),
  user_id: z.number(),
  title: z.string(),
  description: z.string().nullable().optional(),
  tags: tripTagNamesSchema.optional(),
  start_date: z.string().nullable().optional(),
  end_date: z.string().nullable().optional(),
  currency: z.string(),
  cover_image: z.string().nullable().optional(),
  // The photo album link (fork); null/absent when none is set. Shown to everyone who sees the trip's card.
  album_url: z.string().nullable().optional(),
  // Where the cover is cropped (fork); null/absent is centred.
  cover_position: z.string().nullable().optional(),
  is_archived: z.number(),
  reminder_days: z.number(),
  // Optional: a trip cached before the column existed has none, and reads as `split`.
  costs_mode: tripCostsModeSchema.optional(),
  created_at: z.string().optional(),
  updated_at: z.string().optional(),
  // computed in TRIP_SELECT (list/get)
  day_count: z.number().optional(),
  place_count: z.number().optional(),
  is_owner: z.number().optional(),
  owner_username: z.string().optional(),
  shared_count: z.number().optional(),
  // public trips (list/get only): 1 when the caller is a read-only visitor rather
  // than the owner or a member; the owner's publish flag; the caller's own request.
  is_viewer: z.union([z.literal(0), z.literal(1)]).optional(),
  is_public: z.union([z.boolean(), z.number()]).optional(),
  is_anonymous: z.union([z.boolean(), z.number()]).optional(),
  join_request_status: z.string().nullable().optional(),
});
export type Trip = z.infer<typeof tripSchema>;

/**
 * Trip member as returned by the members endpoint
 * (server/src/services/tripService.ts -> listMembers). Owner + collaborators
 * share this shape; `avatar_url` is resolved from the stored avatar.
 */
export const tripMemberSchema = z.object({
  id: z.number(),
  username: z.string(),
  email: z.string().optional(),
  avatar: z.string().nullable().optional(),
  avatar_url: z.string().nullable().optional(),
  role: z.string().optional(),
  added_at: z.string().nullable().optional(),
  invited_by_username: z.string().nullable().optional(),
  // Guest members (#1362): accountless participant, assignable but never able to log in.
  is_guest: z.boolean().optional(),
});
export type TripMember = z.infer<typeof tripMemberSchema>;

// Guest CRUD (#1362) — owner-only management of accountless participants.
export const tripCreateGuestRequestSchema = z.object({
  name: z.string().min(1).max(50),
});
export type TripCreateGuestRequest = z.infer<typeof tripCreateGuestRequestSchema>;

export const tripRenameGuestRequestSchema = z.object({
  name: z.string().min(1).max(50),
});
export type TripRenameGuestRequest = z.infer<typeof tripRenameGuestRequestSchema>;

export const tripCreateRequestSchema = z.object({
  title: z.string().min(1),
  description: z.string().nullable().optional(),
  tags: tripTagNamesSchema.optional(),
  start_date: z.string().nullable().optional(),
  end_date: z.string().nullable().optional(),
  currency: z.string().optional(),
  reminder_days: z.number().int().optional(),
  day_count: z.number().optional(),
});
export type TripCreateRequest = z.infer<typeof tripCreateRequestSchema>;

/** Update is partial; the route runs per-field permission checks on what's present. */
export const tripUpdateRequestSchema = z.object({
  title: z.string().optional(),
  description: z.string().nullable().optional(),
  tags: tripTagNamesSchema.optional(),
  start_date: z.string().nullable().optional(),
  end_date: z.string().nullable().optional(),
  /**
   * How day-attached content follows a date-range change (#1288):
   * 'keep_bookings' (default) — day plans move with the days; dated reservations and
   * accommodations stay on their absolute dates while those remain inside the trip.
   * 'shift_all' — the whole itinerary, bookings included, moves with the range.
   */
  date_shift_mode: z.enum(['keep_bookings', 'shift_all']).optional(),
  currency: z.string().optional(),
  reminder_days: z.number().int().optional(),
  day_count: z.number().optional(),
  is_archived: z.union([z.boolean(), z.number().int()]).optional(),
  // Bounded like a place's image url: a replaced cover is queued for release,
  // and every upload path the old value spells out is one queued object.
  cover_image: z.string().max(2048).nullable().optional(),
  /** Link to a photo album kept elsewhere; null clears it. Needs `trip_edit`. */
  album_url: tripAlbumUrlSchema.nullable().optional(),
  /** Where a cropped cover stays in view; null centres it again. Needs `trip_cover_upload`. */
  cover_position: tripCoverPositionSchema.nullable().optional(),
  /** Costs as totals only or split between the travellers; needs `budget_edit`, not `trip_edit`. */
  costs_mode: tripCostsModeSchema.optional(),
});
export type TripUpdateRequest = z.infer<typeof tripUpdateRequestSchema>;

export const tripCopyRequestSchema = z.object({
  title: z.string().optional(),
});
export type TripCopyRequest = z.infer<typeof tripCopyRequestSchema>;

// Publish or unpublish a trip (owner only).
// `visibility` is the three-way choice; `is_public` is the older two-way one and still
// accepted (true = public, false = private).
export const tripVisibilityLevelSchema = z.enum(['private', 'public', 'anonymous']);
export type TripVisibilityLevel = z.infer<typeof tripVisibilityLevelSchema>;

export const tripVisibilityRequestSchema = z
  .object({
    visibility: tripVisibilityLevelSchema.optional(),
    is_public: z.boolean().optional(),
  })
  .refine((v) => v.visibility !== undefined || v.is_public !== undefined, { message: 'visibility is required' });
export type TripVisibilityRequest = z.infer<typeof tripVisibilityRequestSchema>;

export const tripVisibilityResponseSchema = z.object({
  is_public: z.boolean(),
  visibility: tripVisibilityLevelSchema.optional(),
  // Only the read answers who owns the trip; the write echoes the new state.
  is_owner: z.boolean().optional(),
});

// The caller's own join request on a public trip; null when there is none to act on.
export const tripJoinRequestStatusResponseSchema = z.object({ status: z.string().nullable() });
export const tripJoinRequestSubmitResponseSchema = z.object({ status: z.literal('pending') });

export const tripJoinRequestSchema = z.object({
  id: idSchema,
  trip_id: idSchema,
  user_id: idSchema,
  status: z.string(),
  created_at: z.string().nullable(),
  username: z.string(),
});
export const tripJoinRequestListResponseSchema = z.object({ requests: z.array(tripJoinRequestSchema) });
export const tripJoinRequestDecisionResponseSchema = z.object({ success: z.literal(true), user_id: z.number() });
export const tripJoinRequestCancelResponseSchema = z.object({ success: z.literal(true) });

export const tripAddMemberRequestSchema = z.object({
  identifier: z.string(),
});
export type TripAddMemberRequest = z.infer<typeof tripAddMemberRequestSchema>;

// Hand the trip over to an existing member (#973).
export const tripTransferOwnershipRequestSchema = z.object({
  newOwnerId: z.number().int().positive(),
});
export type TripTransferOwnershipRequest = z.infer<typeof tripTransferOwnershipRequestSchema>;

/**
 * The one trip TREK opens on for a user who wants to land in their trip instead
 * of on the dashboard (GET /api/trips/active). Deliberately narrow: it is read
 * on the very first paint to decide where to navigate, so it carries the id plus
 * enough to label the destination — nothing that would make it as wide (or as
 * slow) as the trip list it replaces there.
 *
 * Relevance order matches the dashboard hero (client sortTrips): the trip
 * running today, else the next one starting, else the most recently started.
 */
export const activeTripSchema = z.object({
  id: z.number(),
  title: z.string(),
  start_date: z.string().nullable().optional(),
  end_date: z.string().nullable().optional(),
});
export type ActiveTrip = z.infer<typeof activeTripSchema>;

// null when the user has no unarchived trip at all — the caller falls back to
// the dashboard rather than navigating into nothing.
export const activeTripResponseSchema = z.object({
  trip: activeTripSchema.nullable(),
});
export type ActiveTripResponse = z.infer<typeof activeTripResponseSchema>;

/**
 * Trips whose places match a dashboard search (#2190), so "that diner in
 * Philly" finds the trip it was on. A few matching place names per trip ride
 * along for the card; title and date matching stays on the client.
 */
export const tripSearchResponseSchema = z.object({
  matches: z.array(
    z.object({
      trip_id: z.number(),
      places: z.array(z.string()),
    }),
  ),
});
export type TripSearchResponse = z.infer<typeof tripSearchResponseSchema>;

/**
 * Query of the trip calendars: the one-time download (GET
 * /api/trips/:id/export.ics) and both subscribable feeds (GET
 * /api/feed/{trip,user}/:token.ics). `days=0` leaves out the all-day summary
 * each day with untimed stops or notes gets (#2602); `days=1` or no value keeps
 * it. Other keys are dropped rather than refused, so a calendar app that adds
 * its own still gets the feed.
 */
export const tripCalendarQuerySchema = z.object({
  days: z.enum(['0', '1']).optional(),
});
export type TripCalendarQuery = z.infer<typeof tripCalendarQuerySchema>;

/**
 * The MCP export's switch for the per-day summary events (#2602): what the
 * routes' `days` query says as 0 or 1, as a boolean for a tool's caller.
 */
export const tripCalendarDayEventsSchema = z.boolean();

// The trips a visitor without a session sees: finished, not archived, opened to anyone.
// `share_token` is set only when the trip has a live public link, the one way in.
export const anonymousTripSchema = z.object({
  id: idSchema,
  title: z.string(),
  description: z.string().nullable(),
  start_date: z.string().nullable(),
  end_date: z.string().nullable(),
  cover_image: z.string().nullable(),
  album_url: z.string().nullable(),
  cover_position: z.string().nullable(),
  share_token: z.string().nullable(),
  day_count: z.number(),
  place_count: z.number(),
  // The end date is past; false for a trip still to come or without dates.
  finished: z.boolean(),
});
export type AnonymousTrip = z.infer<typeof anonymousTripSchema>;

// Totals of the account that opened the most trips to anyone, private trips included
// (the owner's choice): counts and country codes, never a title or a place.
export const anonymousTripStatsSchema = z.object({
  countries: z.array(z.string()),
  totalTrips: z.number(),
  totalDays: z.number(),
  totalPlaces: z.number(),
  totalDistanceKm: z.number(),
});
export type AnonymousTripStats = z.infer<typeof anonymousTripStatsSchema>;

export const anonymousTripListResponseSchema = z.object({ trips: z.array(anonymousTripSchema) });
// Null when no trip is open to anyone.
export const anonymousTripStatsResponseSchema = z.object({ stats: anonymousTripStatsSchema.nullable() });
