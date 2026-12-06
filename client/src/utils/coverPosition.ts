// Where a trip's cover stays in view when a card or the hero crops it: `x% y%`, each 0 to 100.
const POSITION = /^(100|[1-9]?\d)% (100|[1-9]?\d)%$/;

export interface Focus {
  x: number;
  y: number;
}

/** The stored position as a point; centred when there is none or it is not two percentages. */
export function parseCoverPosition(value: string | null | undefined): Focus {
  const m = value ? POSITION.exec(value) : null;
  return m ? { x: Number(m[1]), y: Number(m[2]) } : { x: 50, y: 50 };
}

export function formatCoverPosition({ x, y }: Focus): string {
  return `${Math.round(x)}% ${Math.round(y)}%`;
}

/** A CSS `object-position` / `background-position` for a trip's cover, or undefined to leave it centred. */
export function coverPositionStyle(trip: { cover_position?: string | null }): string | undefined {
  const value = trip.cover_position;
  return value && POSITION.test(value) ? value : undefined;
}
