import { Globe, Lock, Users } from 'lucide-react';
import React from 'react';
import { useTranslation } from '../../i18n';

type TripVisibility = 'private' | 'public' | 'anonymous';

/** Where it sits: the same four places as the album link. */
export type TripVisibilityVariant = 'card' | 'hero' | 'phone';

const CLASS_OF: Record<TripVisibilityVariant, string> = {
  card: 'trip-action-btn trip-visibility-btn',
  // Inside the hero's and the phone cover's own tool rows, which place and size it.
  hero: 'hero-tool trip-visibility-static',
  phone: '',
};

/** The three levels of `trip_public_visibility`, as the dashboard row carries them. */
export function visibilityOf(trip: { is_public?: boolean | number; is_anonymous?: boolean | number }): TripVisibility {
  if (!trip.is_public) return 'private';
  return trip.is_anonymous ? 'anonymous' : 'public';
}

/**
 * A small round icon saying who can see the trip: a lock for private, people for the
 * signed-in users of the instance, a globe for everybody. It is a plain label, not a
 * button, and it never shows on somebody else's public trip, which is public by definition.
 */
export function TripVisibilityBadge({
  trip,
  variant,
  className,
  afterAlbum,
}: {
  trip: { is_public?: boolean | number; is_anonymous?: boolean | number; is_viewer?: number };
  variant: TripVisibilityVariant;
  /** Added to the variant's own classes; the phone cover passes the look of its other tools. */
  className?: string;
  /** The card's album link takes the corner first; the badge moves beside it. */
  afterAlbum?: boolean;
}): React.ReactElement | null {
  const { t } = useTranslation();
  if (trip.is_viewer) return null;
  const level = visibilityOf(trip);
  const label = t(`trips.visibility.${level}`);
  const Icon = level === 'private' ? Lock : level === 'public' ? Users : Globe;
  const after = variant === 'card' && afterAlbum ? ' trip-visibility-after-album' : '';
  return (
    <span
      role="img"
      className={`${CLASS_OF[variant]}${after} ${className ?? ''}`.trim()}
      aria-label={label}
      title={label}
      data-visibility={level}
      style={variant === 'phone' ? { display: 'flex', alignItems: 'center', justifyContent: 'center' } : undefined}
    >
      <Icon size={variant === 'phone' ? 16 : 17} strokeWidth={2.2} aria-hidden="true" />
    </span>
  );
}
