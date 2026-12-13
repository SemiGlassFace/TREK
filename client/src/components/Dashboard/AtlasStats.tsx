import React from 'react';
import { useTranslation } from '../../i18n';
import type { DistanceUnit } from '../../types';
import type { TravelStats } from '../../utils/travelStats';
import { convertDistance, getDistanceUnitLabel } from '../../utils/units';
import { Skeleton } from '../shared/Skeleton';

export interface AtlasTiles {
  atlas: boolean;
  tripsTotal: boolean;
  daysTraveled: boolean;
  distanceFlown: boolean;
}

const ALL_TILES: AtlasTiles = { atlas: true, tripsTotal: true, daysTraveled: true, distanceFlown: true };

function formatCompactDistance(value: number): string {
  const safeValue = Number.isFinite(value) ? Math.max(0, value) : 0;
  // String() keeps a '.' decimal regardless of locale (no "1,5k" in non-English UIs).
  if (safeValue >= 1000) {
    return `${String(Math.round(safeValue / 100) / 10)}k`;
  }
  const rounded = Math.round(safeValue * 10) / 10;
  if (safeValue > 0 && rounded === 0) return '<0.1';
  return String(rounded);
}

/**
 * The passport and totals tiles of the dashboard and of the visitor's start page. Which tiles
 * show is the caller's: the dashboard follows the user's widget settings, a visitor has none.
 */
export function AtlasStats({
  stats,
  distanceUnit = 'metric',
  desktop = ALL_TILES,
  mobile = ALL_TILES,
  className,
}: {
  stats: TravelStats | null;
  distanceUnit?: DistanceUnit;
  desktop?: AtlasTiles;
  mobile?: Pick<AtlasTiles, 'tripsTotal' | 'daysTraveled'>;
  className?: string;
}): React.ReactElement | null {
  const { t } = useTranslation();
  const showAtlas = desktop.atlas;
  const showTrips = desktop.tripsTotal;
  const showDays = desktop.daysTraveled;
  const showDistance = desktop.distanceFlown;
  if (!showAtlas && !showTrips && !showDays && !showDistance) return null;

  // Reflow: the grid spreads the visible tiles to full width (the passport stays
  // proportionally wider). Set as CSS vars so the responsive media queries still win.
  const atlasTemplate =
    [
      desktop.atlas && '1.5fr',
      desktop.tripsTotal && '1fr',
      desktop.daysTraveled && '1fr',
      desktop.distanceFlown && '1fr',
    ]
      .filter(Boolean)
      .join(' ') || '1fr';
  const atlasTemplateM = [mobile.tripsTotal && '1fr', mobile.daysTraveled && '1fr'].filter(Boolean).join(' ') || '1fr';

  // stats stays null until travelStats() answers, and that call carries no loading
  // flag of its own, so every tile below used to render its zero fallback in the
  // meantime. On a slow connection that reads as "no trips", which is the whole of
  // #2115. A dash placeholder says "not yet" where a 0 says "none".
  const statsPending = stats === null;
  const countries = stats?.countries || [];
  const distanceKm = stats?.totalDistanceKm || 0;
  const distance = convertDistance(distanceKm, distanceUnit);
  const distanceText = formatCompactDistance(distance);
  const equatorDistance = convertDistance(40075, distanceUnit);
  const equatorTimes = (distance / equatorDistance).toFixed(2);
  const distanceLabel = getDistanceUnitLabel(distanceUnit);

  return (
    <section
      className={className ? `atlas ${className}` : 'atlas'}
      style={{ '--atlas-template': atlasTemplate, '--atlas-template-m': atlasTemplateM } as React.CSSProperties}
    >
      {showAtlas && (
        <div className="atlas-card passport">
          <div className="label">{t('dashboard.atlas.countriesVisited')}</div>
          <div className="value mono">
            {statsPending ? <Skeleton width={44} height={30} radius={6} /> : countries.length}{' '}
            <span className="unit">{t('dashboard.atlas.ofTotal', { total: 195 })}</span>
          </div>
          <div className="passport-flags">
            {countries.slice(0, 5).map((c, i) => (
              <span key={i} className="flag" title={c}>
                <img src={`https://flagcdn.com/w40/${c.toLowerCase()}.png`} alt={c} loading="lazy" />
              </span>
            ))}
            {countries.length > 5 && <span className="flag more">+{countries.length - 5}</span>}
          </div>
          <div className="delta" />
        </div>
      )}

      {showTrips && (
        <div className="atlas-card">
          <div className="label">{t('dashboard.atlas.tripsTotal')}</div>
          <div className="value mono">
            {statsPending ? <Skeleton width={44} height={30} radius={6} /> : (stats.totalTrips ?? 0)}
          </div>
          <div className="delta">
            {statsPending ? (
              <span className="trek-skeleton delta-pending">{t('dashboard.atlas.placesMapped', { count: 0 })}</span>
            ) : (
              t('dashboard.atlas.placesMapped', { count: stats.totalPlaces ?? 0 })
            )}
          </div>
          <svg className="spark" width="80" height="36" viewBox="0 0 80 36">
            <polyline
              points="0,30 12,26 22,28 32,18 44,22 56,10 68,14 80,4"
              fill="none"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      )}

      {showDays && (
        <div className="atlas-card">
          <div className="label">{t('dashboard.atlas.daysTraveled')}</div>
          <div className="value mono">
            {statsPending ? <Skeleton width={44} height={30} radius={6} /> : (stats.totalDays ?? 0)}{' '}
            <span className="unit">{t('dashboard.atlas.daysUnit')}</span>
          </div>
          <div className="delta">{t('dashboard.atlas.acrossAllTrips')}</div>
          <svg className="spark" width="80" height="36" viewBox="0 0 80 36">
            <path d="M0 30 Q10 24 20 26 T40 20 T60 14 T80 10" fill="none" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
      )}

      {showDistance && (
        <div className="atlas-card">
          <div className="label">{t('dashboard.atlas.distanceFlown')}</div>
          <div className="value mono">
            {statsPending ? <Skeleton width={60} height={30} radius={6} /> : distanceText}{' '}
            <span className="unit">{distanceLabel}</span>
          </div>
          <div className="delta">
            {statsPending ? (
              <span className="trek-skeleton delta-pending">
                {t('dashboard.atlas.aroundEquator', { count: '0.00' })}
              </span>
            ) : (
              t('dashboard.atlas.aroundEquator', { count: equatorTimes })
            )}
          </div>
          <svg className="spark" width="80" height="36" viewBox="0 0 80 36">
            <circle cx="40" cy="18" r="14" fill="none" stroke="oklch(0.88 0.01 70)" strokeWidth="2" />
            <circle
              cx="40"
              cy="18"
              r="14"
              fill="none"
              strokeWidth="2"
              strokeDasharray="58 88"
              strokeLinecap="round"
              transform="rotate(-90 40 18)"
            />
          </svg>
        </div>
      )}
    </section>
  );
}
