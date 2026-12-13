import type { TripPublicVisibility } from '../entities/TripPublicVisibility.entity';
import { Trips } from '../entities/Trips.entity';
import type { DB } from '../kysely/db';
import { toRowId } from '../row-id';
import type { TripAccess, TripSelectRow, TripsRepository } from './Trips.repository';
import { TrekRepository } from './_shared/trek-repository';
import { tripAccessExpr } from './_shared/trip-access';

import type { SelectQueryBuilder } from 'kysely';

/** `TripAccess` as the guard hands it over: `is_viewer` is set for a signed-in non-member of a public trip. */
export interface ViewerTripAccess extends TripAccess {
  is_viewer?: boolean;
}

/**
 * `TripsRepository.tripSelectQuery` knows five tables; the public view also reads the
 * publish flag and the caller's join request. The builder is the same statement, so the
 * widening is a type-level statement only.
 */
type TripSelectBase = ReturnType<TripsRepository['tripSelectQuery']>;
type TripSelectOutput = TripSelectBase extends SelectQueryBuilder<infer _DB, infer _TB, infer O> ? O : never;
type PublicTripDB = Pick<
  DB,
  'trips' | 'users' | 'trip_members' | 'days' | 'places' | 'trip_public_visibility' | 'trip_join_requests'
> & { t: DB['trips']; u: DB['users'] };

/** Fork: a list/detail row that may belong to somebody else's public trip. */
/** One tile of the page a visitor without a session sees. */
export interface AnonymousTripRow {
  id: number;
  title: string;
  description: string | null;
  start_date: string | null;
  end_date: string | null;
  cover_image: string | null;
  album_url: string | null;
  cover_position: string | null;
  share_token: string | null;
  day_count: number;
  place_count: number;
}

export interface PublicTripSelectRow extends TripSelectRow {
  /** 1 for a signed-in non-member reading a public trip, else 0. */
  is_viewer: number;
  is_public: number;
  /** 1 when a published trip is also open to visitors without a session. */
  is_anonymous: number;
  /** The caller's own request on this trip; an accepted one reads as none. */
  join_request_status: string | null;
}

/**
 * The owner's "this trip is public" flag: one row per published trip, none for a
 * private one. Read-only visitors are admitted on the strength of this row alone,
 * so it is deliberately a table of its own and not a column `trips` queries
 * could pick up by accident.
 */
export class TripPublicVisibilityRepository extends TrekRepository<TripPublicVisibility> {
  async isPublic(trip_id: number): Promise<boolean> {
    return (await this.count({ trip: trip_id })) > 0;
  }

  /**
   * The access row of a published trip, flagged as a visitor's, or undefined when the
   * trip is private or gone. Two lookups rather than a join: on the common path (a
   * private trip a stranger asked for) only the one-column flag table is touched.
   */
  async findPublicTrip(trip_id: number): Promise<ViewerTripAccess | undefined> {
    if (!(await this.isPublic(trip_id))) return undefined;
    const row = await this.kysely<Pick<DB, 'trips'>>()
      .selectFrom('trips')
      .select(['id', 'user_id', 'currency'])
      .where('id', '=', trip_id)
      .executeTakeFirst();
    return row ? { id: row.id, user_id: row.user_id, currency: row.currency ?? null, is_viewer: true } : undefined;
  }

  /**
   * `TripsRepository.tripSelectQuery` widened to the trips the caller reached because
   * their owner published them, with the viewer flags computed in the same statement so
   * `feed_token` stays the outermost `NULL` it has to be. Separate from `listForUser` and
   * `findForViewer` on purpose: the MCP tools and the plugin RPC reach those, and "which
   * trips can this principal reach" must stay members-only there.
   */
  private publicTripSelectQuery(user_id: number) {
    const base = this.getEntityManager().getRepository(Trips).tripSelectQuery(user_id);
    return (base as unknown as SelectQueryBuilder<PublicTripDB, 't' | 'u', TripSelectOutput>)
      .leftJoin('trip_members as m', (join) => join.onRef('m.trip_id', '=', 't.id').on('m.user_id', '=', user_id))
      .leftJoin('trip_public_visibility as pv', 'pv.trip_id', 't.id')
      .leftJoin('trip_join_requests as jr', (join) =>
        join.onRef('jr.trip_id', '=', 't.id').on('jr.user_id', '=', user_id).on('jr.status', '!=', 'accepted'),
      )
      .select((eb) => [
        eb
          .case()
          .when(tripAccessExpr(eb, 't.user_id', 'm.user_id', user_id))
          .then(0)
          .else(1)
          .end()
          .as('is_viewer'),
        eb.case().when('pv.trip_id', 'is not', null).then(1).else(0).end().as('is_public'),
        eb.fn.coalesce('pv.anonymous', eb.val(0)).as('is_anonymous'),
        'jr.status as join_request_status',
      ])
      .where((eb) => eb.or([tripAccessExpr(eb, 't.user_id', 'm.user_id', user_id), eb('pv.trip_id', 'is not', null)]));
  }

  async listTrips(user_id: number, archived: number | null): Promise<PublicTripSelectRow[]> {
    let query = this.publicTripSelectQuery(user_id);
    if (archived !== null) query = query.where('t.is_archived', '=', archived);
    return (await query.orderBy('t.created_at', 'desc').execute()) as PublicTripSelectRow[];
  }

  async findTrip(trip_id: number | string, user_id: number): Promise<PublicTripSelectRow | undefined> {
    // toRowId: a spelling no client sends ('1e0', '0x1', '1.0') must answer like an unknown id.
    const id = toRowId(trip_id);
    if (id === null) return undefined;
    const row = await this.publicTripSelectQuery(user_id).where('t.id', '=', id).executeTakeFirst();
    return row as PublicTripSelectRow | undefined;
  }

  /** Publishes the trip, or moves an already published one between signed-in-only and anonymous. */
  async publish(trip_id: number, user_id: number, anonymous = false): Promise<void> {
    await this.upsert(
      { trip: trip_id, enabledByRef: user_id, anonymous: anonymous ? 1 : 0 },
      { onConflictFields: ['trip'], onConflictAction: 'merge', onConflictMergeFields: ['anonymous'] },
    );
  }

  async isAnonymous(trip_id: number): Promise<boolean> {
    return (await this.count({ trip: trip_id, anonymous: 1 })) > 0;
  }

  /**
   * What a visitor without a session may see: the not archived trips, finished or still to
   * come, whose owner opened them to anyone. Columns are named one by one on purpose (no owner, no members,
   * no join requests); `share_token` is the newest link that has not expired, or null,
   * and is the only way into the trip itself.
   */
  async listAnonymousTrips(now: string): Promise<AnonymousTripRow[]> {
    return (await this.kysely<Pick<DB, 'trips' | 'trip_public_visibility' | 'share_tokens' | 'days' | 'places'>>()
      .selectFrom('trips as t')
      .innerJoin('trip_public_visibility as pv', 'pv.trip_id', 't.id')
      .select((eb) => [
        't.id',
        't.title',
        't.description',
        't.start_date',
        't.end_date',
        't.cover_image',
        't.album_url',
        't.cover_position',
        eb
          .selectFrom('share_tokens as s')
          .select('s.token')
          .whereRef('s.trip_id', '=', 't.id')
          .where((w) => w.or([w('s.expires_at', 'is', null), w('s.expires_at', '>', now)]))
          .orderBy('s.id', 'desc')
          .limit(1)
          .as('share_token'),
        eb
          .selectFrom('days as d')
          .select((c) => c.fn.countAll<number>().as('n'))
          .whereRef('d.trip_id', '=', 't.id')
          .as('day_count'),
        eb
          .selectFrom('places as p')
          .select((c) => c.fn.countAll<number>().as('n'))
          .whereRef('p.trip_id', '=', 't.id')
          .as('place_count'),
      ])
      .where('pv.anonymous', '=', 1)
      .where((eb) => eb.or([eb('t.is_archived', '=', 0), eb('t.is_archived', 'is', null)]))
      .orderBy('t.end_date', 'desc')
      .execute()) as AnonymousTripRow[];
  }

  /** The account whose figures the start page shows: the owner of the most anonymous, unarchived trips. */
  async findAnonymousStatsOwner(): Promise<number | null> {
    const row = await this.kysely<Pick<DB, 'trips' | 'trip_public_visibility'>>()
      .selectFrom('trip_public_visibility as pv')
      .innerJoin('trips as t', 't.id', 'pv.trip_id')
      .select('t.user_id')
      .where('pv.anonymous', '=', 1)
      .where((eb) => eb.or([eb('t.is_archived', '=', 0), eb('t.is_archived', 'is', null)]))
      .groupBy('t.user_id')
      .orderBy((eb) => eb.fn.countAll(), 'desc')
      .orderBy('t.user_id', 'asc')
      .limit(1)
      .executeTakeFirst();
    return row?.user_id ?? null;
  }

  async unpublish(trip_id: number): Promise<void> {
    await this.nativeDelete({ trip: trip_id });
  }
}
