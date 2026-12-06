import { canShareTrips, canWrite } from '../../mcp/scopes';
import { noAccess } from '../../mcp/tools/_shared';
import {
  McpController,
  Tool,
  type McpContext,
  TOOL_ANNOTATIONS_READONLY,
  TOOL_ANNOTATIONS_WRITE,
  ok,
} from '../../nest-mcp';
import { AuditService } from '../audit/audit.service';
import { TripPublicService } from './trip-public.service';
import { idSchema, tripVisibilityLevelSchema } from '@trek/shared';
import type { TripVisibilityLevel } from '@trek/shared';

/**
 * Who may see a trip, mirroring GET and PUT /api/trips/:id/visibility.
 *
 * Changing it is owner-only, exactly as on the route (`TripOwnerGuard`): the
 * literal `user_id` test, not a permission an admin can lower. It needs both
 * `trips:share` and `trips:write`, like the invite link, because publishing a
 * trip hands it to people who are not on it. Reading is open to anybody who can
 * already open the trip.
 */
@McpController()
export class TripPublicMcp {
  constructor(
    private readonly publicTrips: TripPublicService,
    private readonly audit: AuditService,
  ) {}

  @Tool({
    name: 'get_trip_visibility',
    description:
      'Get who can see a trip: private (members only), public (every signed-in user, read-only, with join requests) or anonymous (everybody, also visitors without an account, on the start page).',
    inputSchema: {
      tripId: idSchema,
    },
    annotations: TOOL_ANNOTATIONS_READONLY,
    access: (ctx) => canShareTrips(ctx.scopes) && canWrite(ctx.scopes, 'trips'),
  })
  async getTripVisibility({ tripId }: { tripId: number }, ctx: McpContext) {
    if (!(await this.publicTrips.getTrip(tripId, ctx.userId))) return noAccess();
    const visibility = await this.publicTrips.visibilityOf(tripId);
    return ok({ tripId, visibility, is_public: visibility !== 'private' });
  }

  @Tool({
    name: 'set_trip_visibility',
    description:
      'Set who can see a trip. private: members only (pending join requests are dropped). public: every signed-in user can open it read-only and ask to join. anonymous: everybody, also visitors without an account, can see it on the start page. Only the trip owner can change this. It does not touch the read-only share link: create_share_link is a separate thing.',
    inputSchema: {
      tripId: idSchema,
      visibility: tripVisibilityLevelSchema,
    },
    annotations: TOOL_ANNOTATIONS_WRITE,
    access: (ctx) => canShareTrips(ctx.scopes) && canWrite(ctx.scopes, 'trips'),
  })
  async setTripVisibility(
    { tripId, visibility }: { tripId: number; visibility: TripVisibilityLevel },
    ctx: McpContext,
  ) {
    if (!(await this.publicTrips.isOwner(tripId, ctx.userId))) return noAccess();
    await this.publicTrips.setVisibility(tripId, visibility, ctx.userId);
    await this.audit.writeAudit({
      userId: ctx.userId,
      action: 'trip.visibility',
      ip: null,
      details: { tripId, is_public: visibility !== 'private', visibility },
    });
    return ok({ tripId, visibility, is_public: visibility !== 'private' });
  }
}
