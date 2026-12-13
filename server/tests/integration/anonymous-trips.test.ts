/**
 * Anonymous trips: a published trip can be open to visitors without a session
 * (ANONTRIP-xxx). They get a list of unarchived trips, finished or to come, and, per trip, the
 * public link when there is one. Most cases are negatives: what must not leak.
 */
import { buildApp } from '../../src/bootstrap';
import { ANONYMOUS_STATS_PER_MINUTE } from '../../src/nest/atlas/anonymous-stats.controller';
import { authCookie } from '../helpers/auth';
import type { FactoryOrm } from '../helpers/factories/context';
import { makeShareToken, makeTrip } from '../helpers/factories/trips';
import { makeUser } from '../helpers/factories/users';
import { MikroORM } from '@mikro-orm/core';
import type { INestApplication } from '@nestjs/common';

import type { Application } from 'express';
import request from 'supertest';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';

let nestApp: INestApplication;
let app: Application;
let orm: FactoryOrm;

beforeAll(async () => {
  nestApp = await buildApp();
  app = nestApp.getHttpAdapter().getInstance();
  orm = nestApp.get(MikroORM);
});
afterAll(async () => {
  await nestApp.close();
});

const as = (userId: number) => ({ Cookie: authCookie(userId) });
const setVisibility = (tripId: number, ownerId: number, body: object) =>
  request(app).put(`/api/trips/${tripId}/visibility`).set(as(ownerId)).send(body);
const anonymousList = async () =>
  (await request(app).get('/api/anonymous-trips')).body.trips as Array<Record<string, unknown> & { id: number }>;

const PAST = { start_date: '2020-01-01', end_date: '2020-01-03' };

describe('ANONTRIP visibility levels', () => {
  it('ANONTRIP-001 PUT accepts each level and GET reports it', async () => {
    const { user: owner } = await makeUser(orm);
    const trip = await makeTrip(orm, owner.id, PAST);
    const levels = ['anonymous', 'public', 'private'] as const;
    // One level after the other: each PUT replaces the one before it.
    await levels.reduce(async (before, visibility) => {
      await before;
      const put = await setVisibility(trip.id, owner.id, { visibility });
      expect(put.status).toBe(200);
      expect(put.body).toEqual({ is_public: visibility !== 'private', visibility });
      const get = await request(app).get(`/api/trips/${trip.id}/visibility`).set(as(owner.id));
      expect(get.body).toMatchObject({ is_public: visibility !== 'private', visibility, is_owner: true });
    }, Promise.resolve());
  });

  it('ANONTRIP-002 the old is_public body still works and means signed-in only', async () => {
    const { user: owner } = await makeUser(orm);
    const trip = await makeTrip(orm, owner.id, PAST);
    expect((await setVisibility(trip.id, owner.id, { is_public: true })).body.visibility).toBe('public');
    expect((await setVisibility(trip.id, owner.id, { is_public: false })).body.visibility).toBe('private');
  });

  it('ANONTRIP-003 an empty body is refused', async () => {
    const { user: owner } = await makeUser(orm);
    const trip = await makeTrip(orm, owner.id, PAST);
    expect((await setVisibility(trip.id, owner.id, {})).status).toBe(400);
  });
});

describe('ANONTRIP the visitor list', () => {
  it('ANONTRIP-010 needs no session and lists only anonymous, unarchived trips, finished or still to come', async () => {
    const { user: owner } = await makeUser(orm);
    const open = await makeTrip(orm, owner.id, { ...PAST, title: 'open' });
    const signedInOnly = await makeTrip(orm, owner.id, PAST);
    const priv = await makeTrip(orm, owner.id, PAST);
    const archived = await makeTrip(orm, owner.id, { ...PAST, is_archived: 1 });
    const future = await makeTrip(orm, owner.id, { start_date: '2999-01-01', end_date: '2999-01-03' });
    const undated = await makeTrip(orm, owner.id);
    await setVisibility(open.id, owner.id, { visibility: 'anonymous' });
    await setVisibility(signedInOnly.id, owner.id, { visibility: 'public' });
    await setVisibility(archived.id, owner.id, { visibility: 'anonymous' });
    await setVisibility(future.id, owner.id, { visibility: 'anonymous' });
    await setVisibility(undated.id, owner.id, { visibility: 'anonymous' });

    const res = await request(app).get('/api/anonymous-trips');
    expect(res.status).toBe(200);
    const ids = res.body.trips.map((t: { id: number }) => t.id);
    for (const shown of [open, future, undated]) expect(ids).toContain(shown.id);
    for (const hidden of [signedInOnly, priv, archived]) expect(ids).not.toContain(hidden.id);
  });

  it('ANONTRIP-016 a trip is finished once its end date is past, and the ones to come are listed first', async () => {
    const { user: owner } = await makeUser(orm);
    const finished = await makeTrip(orm, owner.id, { ...PAST, title: 'done' });
    const soon = await makeTrip(orm, owner.id, { start_date: '2998-01-01', end_date: '2998-01-03' });
    const later = await makeTrip(orm, owner.id, { start_date: '2999-01-01', end_date: '2999-01-03' });
    const undated = await makeTrip(orm, owner.id);
    for (const t of [finished, later, soon, undated]) await setVisibility(t.id, owner.id, { visibility: 'anonymous' });

    const list = (await anonymousList()).filter((t) => [finished, soon, later, undated].some((x) => x.id === t.id));
    expect(list.map((t) => t.id)).toEqual([soon.id, later.id, undated.id, finished.id]);
    expect(list.map((t) => t.finished)).toEqual([false, false, false, true]);
  });

  it('ANONTRIP-011 a tile carries no owner, member or request data', async () => {
    const { user: owner } = await makeUser(orm);
    const trip = await makeTrip(orm, owner.id, { ...PAST, title: 'plain' });
    await setVisibility(trip.id, owner.id, { visibility: 'anonymous' });
    const tile = (await anonymousList()).find((t) => t.id === trip.id);
    if (!tile) throw new Error('the anonymous trip is missing from the list');
    expect(Object.keys(tile).sort()).toEqual([
      'album_url',
      'cover_image',
      'cover_position',
      'day_count',
      'description',
      'end_date',
      'finished',
      'id',
      'place_count',
      'share_token',
      'start_date',
      'title',
    ]);
    expect(tile.day_count).toBe(3);
    expect(tile.share_token).toBeNull();
  });

  it('ANONTRIP-012 the link is handed out only while it is live', async () => {
    const { user: owner } = await makeUser(orm);
    const trip = await makeTrip(orm, owner.id, PAST);
    const expired = await makeTrip(orm, owner.id, PAST);
    const signedIn = await makeTrip(orm, owner.id, PAST);
    await setVisibility(trip.id, owner.id, { visibility: 'anonymous' });
    await setVisibility(expired.id, owner.id, { visibility: 'anonymous' });
    await setVisibility(signedIn.id, owner.id, { visibility: 'public' });
    const link = await makeShareToken(orm, trip.id, owner.id);
    await makeShareToken(orm, expired.id, owner.id, { expires_at: '2001-01-01 00:00:00' });
    await makeShareToken(orm, signedIn.id, owner.id);

    const list = await anonymousList();
    expect(list.find((t) => t.id === trip.id)?.share_token).toBe(link.token);
    expect(list.find((t) => t.id === expired.id)?.share_token).toBeNull();
    expect(list.find((t) => t.id === signedIn.id)).toBeUndefined();
  });

  it('ANONTRIP-013 going back to signed-in only or private takes the trip off the list', async () => {
    const { user: owner } = await makeUser(orm);
    const trip = await makeTrip(orm, owner.id, PAST);
    await setVisibility(trip.id, owner.id, { visibility: 'anonymous' });
    expect((await anonymousList()).some((t) => t.id === trip.id)).toBe(true);
    await setVisibility(trip.id, owner.id, { visibility: 'public' });
    expect((await anonymousList()).some((t) => t.id === trip.id)).toBe(false);
  });

  it('ANONTRIP-014 a signed-in user still sees an anonymous trip like any public one', async () => {
    const { user: owner } = await makeUser(orm);
    const { user: stranger } = await makeUser(orm);
    const trip = await makeTrip(orm, owner.id, PAST);
    await setVisibility(trip.id, owner.id, { visibility: 'anonymous' });
    const res = await request(app).get('/api/trips?archived=0').set(as(stranger.id));
    expect(res.body.trips.some((t: { id: number }) => t.id === trip.id)).toBe(true);
  });

  it('ANONTRIP-015 the trip itself and its join requests stay closed without a session', async () => {
    const { user: owner } = await makeUser(orm);
    const trip = await makeTrip(orm, owner.id, PAST);
    await setVisibility(trip.id, owner.id, { visibility: 'anonymous' });
    const urls = [`/api/trips/${trip.id}`, `/api/trips/${trip.id}/days`, `/api/trips/${trip.id}/visibility`];
    const statuses = await Promise.all(urls.map(async (url) => (await request(app).get(url)).status));
    expect(statuses).toEqual([401, 401, 401]);
    expect((await request(app).post(`/api/trips/${trip.id}/join-request`)).status).toBe(401);
  });
});

describe('ANONTRIP the totals', () => {
  it('ANONTRIP-020 are those of the account with the most open trips, private trips counted', async () => {
    const { user: owner } = await makeUser(orm);
    const opened = await Promise.all(Array.from({ length: 12 }, () => makeTrip(orm, owner.id, PAST)));
    await makeTrip(orm, owner.id, PAST);
    await opened.reduce(async (before, trip) => {
      await before;
      await setVisibility(trip.id, owner.id, { visibility: 'anonymous' });
    }, Promise.resolve());
    const { stats } = (await request(app).get('/api/anonymous-trips/stats')).body;
    expect(stats.totalTrips).toBe(13);
    expect(Object.keys(stats).sort()).toEqual([
      'countries',
      'totalDays',
      'totalDistanceKm',
      'totalPlaces',
      'totalTrips',
    ]);
  });

  it('ANONTRIP-021 refuses a visitor who asks too often', async () => {
    const statuses = await Promise.all(
      Array.from({ length: ANONYMOUS_STATS_PER_MINUTE + 1 }, () => request(app).get('/api/anonymous-trips/stats')),
    );
    expect(statuses.map((res) => res.status)).toContain(429);
  });
});
