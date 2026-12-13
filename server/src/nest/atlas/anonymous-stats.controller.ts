import { Public } from '../auth-core/public.decorator';
import { RateLimitService } from '../common/rate-limit.service';
import { ResponseContract } from '../common/response-contract';
import { PublicTripAccessService } from '../permissions/public-trip-access.service';
import { AtlasService } from './atlas.service';
import { Controller, Get, HttpException, Req } from '@nestjs/common';
import { anonymousTripStatsResponseSchema } from '@trek/shared';

import type { Request } from 'express';

// Per visitor address: the totals walk the whole footprint of an account, and no session stands in front.
export const ANONYMOUS_STATS_PER_MINUTE = 30;

/**
 * GET /api/anonymous-trips/stats — the dashboard's totals on the start page of a visitor
 * without a session. They are those of the account with the most trips open to anyone,
 * private trips included (the owner's choice), cut down to counts and country codes.
 * Here beside TravelStatsController, so trip-public does not have to depend on atlas.
 */
@Controller('api/anonymous-trips')
export class AnonymousStatsController {
  constructor(
    private readonly atlas: AtlasService,
    private readonly publicTrips: PublicTripAccessService,
    private readonly rl: RateLimitService,
  ) {}

  @Get('stats')
  @Public('Counts and country codes for the start page, only while a trip is open to anyone')
  @ResponseContract(anonymousTripStatsResponseSchema)
  async stats(@Req() req: Request) {
    const key = req.ip || 'unknown';
    if (!(await this.rl.check('anonymous-stats', key, ANONYMOUS_STATS_PER_MINUTE, 60_000, Date.now()))) {
      throw new HttpException({ error: 'Too many requests. Please slow down.' }, 429);
    }
    const ownerId = await this.publicTrips.findAnonymousStatsOwner();
    if (ownerId === null) return { stats: null };
    const { countries, totalTrips, totalDays, totalPlaces, totalDistanceKm } = await this.atlas.getTravelStats(ownerId);
    return { stats: { countries, totalTrips, totalDays, totalPlaces, totalDistanceKm } };
  }
}
