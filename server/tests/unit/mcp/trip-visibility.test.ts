/**
 * set_trip_visibility / get_trip_visibility: the MCP side of PUT and GET
 * /api/trips/:id/visibility. The owner changes it, nobody else does, and the
 * level shows up on the anonymous start page's endpoint.
 */
import { TripPublicVisibility } from '../../../src/db/entities/TripPublicVisibility.entity';
import { countRows } from '../../helpers/factories/rows';
import { addTripMember, makeTrip } from '../../helpers/factories/trips';
import { makeUser } from '../../helpers/factories/users';
import { createMcpHarness, parseToolResult, type McpHarness } from '../../helpers/mcp-harness';
import { resetDatabase } from '../../helpers/reset-database';
import { bootTestApp } from '../../helpers/test-app';
import { MikroORM } from '@mikro-orm/core';

import { describe, it, expect, beforeAll, beforeEach, afterAll } from 'vitest';

let orm: MikroORM;

beforeAll(async () => {
  orm = (await bootTestApp()).get(MikroORM);
});

beforeEach(async () => {
  await resetDatabase(orm);
});

afterAll(async () => {
  await (await bootTestApp()).close();
});

async function withHarness(userId: number, fn: (h: McpHarness) => Promise<void>) {
  const h = await createMcpHarness({ userId, withResources: false });
  try {
    await fn(h);
  } finally {
    await h.cleanup();
  }
}

const get = (h: McpHarness, tripId: number) =>
  h.client.callTool({ name: 'get_trip_visibility', arguments: { tripId } });
const set = (h: McpHarness, tripId: number, visibility: string) =>
  h.client.callTool({ name: 'set_trip_visibility', arguments: { tripId, visibility } });

describe('Tool: set_trip_visibility / get_trip_visibility', () => {
  it('walks a trip through private, public, anonymous and back', async () => {
    const { user } = await makeUser(orm);
    const trip = await makeTrip(orm, user.id);
    await withHarness(user.id, async (h) => {
      expect(parseToolResult(await get(h, trip.id))).toMatchObject({ visibility: 'private', is_public: false });
      const walk = async (level: 'public' | 'anonymous' | 'private') => {
        expect(parseToolResult(await set(h, trip.id, level))).toMatchObject({
          visibility: level,
          is_public: level !== 'private',
        });
        expect(parseToolResult(await get(h, trip.id))).toMatchObject({ visibility: level });
      };
      await walk('public');
      await walk('anonymous');
      await walk('private');
    });
    expect(await countRows(orm, TripPublicVisibility, { trip: trip.id })).toBe(0);
  });

  it('refuses a collaborator, and the level stays as it was', async () => {
    const { user: owner } = await makeUser(orm);
    const { user: member } = await makeUser(orm);
    const trip = await makeTrip(orm, owner.id);
    await addTripMember(orm, trip.id, member.id);
    await withHarness(member.id, async (h) => {
      const res = await set(h, trip.id, 'anonymous');
      expect(res.isError).toBe(true);
      expect(parseToolResult(await get(h, trip.id))).toMatchObject({ visibility: 'private' });
    });
  });

  it('does not reveal a trip to a stranger', async () => {
    const { user: owner } = await makeUser(orm);
    const { user: stranger } = await makeUser(orm);
    const trip = await makeTrip(orm, owner.id);
    await withHarness(stranger.id, async (h) => {
      expect((await get(h, trip.id)).isError).toBe(true);
      expect((await set(h, trip.id, 'public')).isError).toBe(true);
    });
  });

  it('rejects a level that is not one of the three', async () => {
    const { user } = await makeUser(orm);
    const trip = await makeTrip(orm, user.id);
    await withHarness(user.id, async (h) => {
      expect((await set(h, trip.id, 'everyone')).isError).toBe(true);
    });
  });
});
