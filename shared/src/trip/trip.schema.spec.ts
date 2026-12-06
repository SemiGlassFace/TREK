import {
  MAX_TRIP_DAYS,
  tripSpanDays,
  tripCreateRequestSchema,
  tripUpdateRequestSchema,
  tripAddMemberRequestSchema,
  activeTripResponseSchema,
  tripCalendarQuerySchema,
  tripSchema,
} from './trip.schema';

import { describe, it, expect } from 'vitest';

describe('tripCreateRequestSchema', () => {
  it('requires a title; dates/currency/reminder optional', () => {
    expect(tripCreateRequestSchema.safeParse({ title: 'Japan' }).success).toBe(true);
    expect(
      tripCreateRequestSchema.safeParse({
        title: 'Japan',
        start_date: '2026-07-01',
        day_count: 7,
      }).success,
    ).toBe(true);
    expect(tripCreateRequestSchema.safeParse({}).success).toBe(false);
  });
});

describe('MAX_TRIP_DAYS', () => {
  it('lets a trip run past a year and keeps day numbers to three digits (#2403)', () => {
    expect(MAX_TRIP_DAYS).toBeGreaterThan(366);
    expect(MAX_TRIP_DAYS).toBeLessThan(1000);
  });
});

describe('tripSpanDays', () => {
  it('counts both ends, across a leap day and a year boundary', () => {
    expect(tripSpanDays('2026-07-01', '2026-07-01')).toBe(1);
    expect(tripSpanDays('2026-07-01', '2026-07-07')).toBe(7);
    expect(tripSpanDays('2024-02-28', '2024-03-01')).toBe(3);
    expect(tripSpanDays('2025-01-26', '2026-01-28')).toBe(368);
  });

  it('goes below one when the end precedes the start', () => {
    expect(tripSpanDays('2026-07-07', '2026-07-01')).toBe(-5);
  });
});

describe('tripUpdateRequestSchema', () => {
  it('is fully partial and accepts is_archived + cover_image', () => {
    expect(tripUpdateRequestSchema.safeParse({}).success).toBe(true);
    expect(tripUpdateRequestSchema.safeParse({ is_archived: 1, cover_image: null }).success).toBe(true);
  });

  it('bounds cover_image like a place image url: a replaced cover is queued for release', () => {
    expect(tripUpdateRequestSchema.safeParse({ cover_image: `/uploads/covers/${'a'.repeat(2000)}` }).success).toBe(
      true,
    );
    expect(tripUpdateRequestSchema.safeParse({ cover_image: 'x'.repeat(2049) }).success).toBe(false);
  });

  it('takes the costs mode, split or totals and nothing else (#1714)', () => {
    expect(tripUpdateRequestSchema.safeParse({ costs_mode: 'totals' }).success).toBe(true);
    expect(tripUpdateRequestSchema.safeParse({ costs_mode: 'split' }).success).toBe(true);
    expect(tripUpdateRequestSchema.safeParse({ costs_mode: 'none' }).success).toBe(false);
    expect(tripUpdateRequestSchema.safeParse({ costs_mode: null }).success).toBe(false);
  });
});

describe('tripSchema', () => {
  const trip = { id: 1, user_id: 1, title: 'Japan', currency: 'EUR', is_archived: 0, reminder_days: 3 };

  it('reads the costs mode, and a trip cached without one still parses (#1714)', () => {
    expect(tripSchema.parse({ ...trip, costs_mode: 'totals' }).costs_mode).toBe('totals');
    expect(tripSchema.safeParse(trip).success).toBe(true);
    expect(tripSchema.safeParse({ ...trip, costs_mode: 'shares' }).success).toBe(false);
  });
});

describe('tripAddMemberRequestSchema', () => {
  it('requires an identifier', () => {
    expect(tripAddMemberRequestSchema.safeParse({ identifier: 'bob@x.y' }).success).toBe(true);
    expect(tripAddMemberRequestSchema.safeParse({}).success).toBe(false);
  });
});

describe('activeTripResponseSchema', () => {
  it('accepts a trip with or without dates, and an explicit null', () => {
    expect(activeTripResponseSchema.safeParse({ trip: { id: 1, title: 'Japan' } }).success).toBe(true);
    expect(
      activeTripResponseSchema.safeParse({ trip: { id: 1, title: 'Japan', start_date: null, end_date: null } }).success,
    ).toBe(true);
    expect(activeTripResponseSchema.safeParse({ trip: null }).success).toBe(true);
  });

  it('rejects a missing trip key — "no trip" is null, not absent', () => {
    expect(activeTripResponseSchema.safeParse({}).success).toBe(false);
    expect(activeTripResponseSchema.safeParse({ trip: { title: 'Japan' } }).success).toBe(false);
  });
});

describe('tripCalendarQuerySchema', () => {
  it('takes days=0 or days=1, or nothing (#2602)', () => {
    expect(tripCalendarQuerySchema.parse({})).toEqual({});
    expect(tripCalendarQuerySchema.parse({ days: '0' })).toEqual({ days: '0' });
    expect(tripCalendarQuerySchema.parse({ days: '1' })).toEqual({ days: '1' });
  });

  it('refuses any other days value', () => {
    for (const days of ['false', '2', '', 0]) {
      expect(tripCalendarQuerySchema.safeParse({ days }).success).toBe(false);
    }
  });

  it('drops keys a calendar app adds of its own', () => {
    expect(tripCalendarQuerySchema.parse({ days: '0', client: 'ios' })).toEqual({ days: '0' });
  });
});

describe('tripUpdateRequestSchema album_url', () => {
  it('accepts an http(s) link, null (clears it) and leaves it out', () => {
    expect(tripUpdateRequestSchema.safeParse({ album_url: 'https://photos.example.com/a/1' }).success).toBe(true);
    expect(tripUpdateRequestSchema.safeParse({ album_url: 'http://nas.local/album' }).success).toBe(true);
    expect(tripUpdateRequestSchema.safeParse({ album_url: null }).success).toBe(true);
    expect(tripUpdateRequestSchema.safeParse({}).success).toBe(true);
  });

  it('refuses a link that is not http(s), so it never becomes a script href', () => {
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', 'ftp://host/a', 'not a url', '//host/a', '']) {
      expect(tripUpdateRequestSchema.safeParse({ album_url: bad }).success).toBe(false);
    }
  });

  it('bounds the link', () => {
    expect(tripUpdateRequestSchema.safeParse({ album_url: `https://a.example/${'x'.repeat(2049)}` }).success).toBe(
      false,
    );
  });
});

describe('tripUpdateRequestSchema cover_position', () => {
  it('accepts two percentages from 0 to 100, null (centres it) and leaves it out', () => {
    for (const ok of ['0% 0%', '50% 50%', '100% 100%', '7% 93%']) {
      expect(tripUpdateRequestSchema.safeParse({ cover_position: ok }).success).toBe(true);
    }
    expect(tripUpdateRequestSchema.safeParse({ cover_position: null }).success).toBe(true);
    expect(tripUpdateRequestSchema.safeParse({}).success).toBe(true);
  });

  it('refuses anything else, since the value lands in a style attribute', () => {
    for (const bad of [
      '101% 50%',
      '-1% 50%',
      '50% 50',
      '50%  50%',
      '5.5% 50%',
      'center',
      '50% 50%; x:y',
      'url(x)',
      '',
    ]) {
      expect(tripUpdateRequestSchema.safeParse({ cover_position: bad }).success).toBe(false);
    }
  });
});
