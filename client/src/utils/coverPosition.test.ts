import { describe, expect, it } from 'vitest';
import { coverPositionStyle, formatCoverPosition, parseCoverPosition } from './coverPosition';

// FE-UTIL-COVERPOS-001 onwards

describe('cover position', () => {
  it('FE-UTIL-COVERPOS-001: a stored position is read as a point, anything else as the centre', () => {
    expect(parseCoverPosition('20% 80%')).toEqual({ x: 20, y: 80 });
    expect(parseCoverPosition('0% 100%')).toEqual({ x: 0, y: 100 });
    for (const bad of [null, undefined, '', 'center', '101% 50%', '50% 50%; x', '5.5% 50%']) {
      expect(parseCoverPosition(bad)).toEqual({ x: 50, y: 50 });
    }
  });

  it('FE-UTIL-COVERPOS-002: a point is written as two rounded percentages', () => {
    expect(formatCoverPosition({ x: 33.4, y: 66.6 })).toBe('33% 67%');
  });

  it('FE-UTIL-COVERPOS-003: only a valid stored position becomes a style, so nothing else reaches a style attribute', () => {
    expect(coverPositionStyle({ cover_position: '10% 90%' })).toBe('10% 90%');
    expect(coverPositionStyle({ cover_position: null })).toBeUndefined();
    expect(coverPositionStyle({})).toBeUndefined();
    expect(coverPositionStyle({ cover_position: 'url(x)' })).toBeUndefined();
  });
});
