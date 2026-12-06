import type { AnonymousTrip } from '@trek/shared';
import { ArrowRight } from 'lucide-react';
import React from 'react';
import { useTranslation } from '../../i18n';
import { coverPositionStyle } from '../../utils/coverPosition';
import { TripAlbumLink } from './TripAlbumLink';

const dayLabel = (date: string | null, locale: string): string | null =>
  date ? new Date(`${date}T00:00:00Z`).toLocaleDateString(locale, { dateStyle: 'medium', timeZone: 'UTC' }) : null;

/**
 * A finished trip as a visitor without a session sees it: cover, dates and counts, no
 * owner, no actions. It opens through the trip's public link when it has one.
 */
export function AnonymousTripCard({
  trip,
  locale,
  onOpen,
}: {
  trip: AnonymousTrip;
  locale: string;
  onOpen: () => void;
}): React.ReactElement {
  const { t } = useTranslation();
  const linked = !!trip.share_token;
  return (
    <div
      className="trip-card"
      data-no-press
      role={linked ? 'button' : undefined}
      tabIndex={linked ? 0 : undefined}
      title={linked ? undefined : t('trips.anonymous.noLink')}
      style={linked ? undefined : { cursor: 'default' }}
      onClick={linked ? onOpen : undefined}
      onKeyDown={
        linked
          ? (e) => {
              if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                onOpen();
              }
            }
          : undefined
      }
    >
      <div className="trip-cover">
        {trip.cover_image ? (
          <img src={trip.cover_image} alt={trip.title} style={{ objectPosition: coverPositionStyle(trip) }} />
        ) : (
          <div className="h-full w-full bg-surface-secondary" />
        )}
        <TripAlbumLink url={trip.album_url} variant="card" />
        <div className="trip-cover-content">
          {trip.description && (
            <p className="trip-desc trip-desc-cover" title={trip.description}>
              {trip.description}
            </p>
          )}
          <h3 className="trip-name">{trip.title}</h3>
        </div>
      </div>
      <div className="trip-body">
        <div className="trip-dates">
          <span className="date-num">{dayLabel(trip.start_date, locale)}</span>
          <span className="date-arrow">
            <ArrowRight size={11} />
          </span>
          <span className="date-num">{dayLabel(trip.end_date, locale)}</span>
        </div>
        <div className="trip-meta" style={{ gridTemplateColumns: 'repeat(2, 1fr)' }}>
          <div>
            <span className="n mono">{trip.day_count}</span>
            <span className="k">{t('dashboard.days', { count: trip.day_count })}</span>
          </div>
          <div>
            <span className="n mono">{trip.place_count}</span>
            <span className="k">{t('dashboard.places', { count: trip.place_count })}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
