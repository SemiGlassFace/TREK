import { LogIn } from 'lucide-react';
import React from 'react';
import { AnonymousTripCard } from '../components/Dashboard/AnonymousTripCard';
import EmptyState from '../components/shared/EmptyState';
import { TripCardSkeleton } from '../components/shared/Skeleton';
import '../styles/dashboard.css';
import { useAnonymousDashboard } from './anonymous/useAnonymousDashboard';

/** What a visitor without a session lands on instead of the sign-in form. */
export default function AnonymousDashboardPage(): React.ReactElement {
  const { t, locale, trips, isLoading, loadError, openTrip, signIn } = useAnonymousDashboard();
  return (
    <div className="trek-dash trek-dash-shell" style={{ '--nav-h': '0px' } as React.CSSProperties}>
      <div className="trek-dash-scroll">
        <main className="page" data-no-sidebar="true">
          <div className="page-main">
            <div
              className="trips-head"
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                margin: '18px 0',
              }}
            >
              <h1 className="m-0 text-title font-semibold text-content">{t('dashboard.mobile.completed')}</h1>
              <button
                type="button"
                className="tool-action"
                onClick={signIn}
                style={{
                  height: 38,
                  borderRadius: 11,
                  padding: '0 14px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <LogIn size={16} /> {t('login.signIn')}
              </button>
            </div>
            {loadError && (
              <div className="dash-error" role="alert">
                <span className="dash-error-txt">{t('dashboard.loadErrorBanner')}</span>
              </div>
            )}
            {!isLoading && !loadError && trips.length === 0 && (
              <div className="trips-empty">
                <EmptyState scene="dashboard" title={t('trips.anonymous.empty')} />
              </div>
            )}
            <div className="trips">
              {trips.map((trip) => (
                <AnonymousTripCard key={trip.id} trip={trip} locale={locale} onOpen={() => openTrip(trip)} />
              ))}
              {isLoading && (
                <>
                  <TripCardSkeleton />
                  <TripCardSkeleton />
                  <TripCardSkeleton />
                </>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
