import { LogIn } from 'lucide-react';
import React from 'react';
import { AnonymousTripCard } from '../components/Dashboard/AnonymousTripCard';
import EmptyState from '../components/shared/EmptyState';
import { TripCardSkeleton } from '../components/shared/Skeleton';
import '../styles/dashboard.css';
import { useAnonymousDashboard } from './anonymous/useAnonymousDashboard';

const HEADING = 'm-0 text-title font-semibold text-content';

/** What a visitor without a session lands on instead of the sign-in form. */
export default function AnonymousDashboardPage(): React.ReactElement {
  const { t, locale, trips, planned, finished, isLoading, loadError, openTrip, signIn } = useAnonymousDashboard();
  // The trips to come, then the finished ones under a dividing line; a section nobody has filled is left out.
  const sections = [
    { key: 'planned', title: t('dashboard.filter.planned'), items: planned },
    { key: 'finished', title: t('dashboard.mobile.completed'), items: finished },
  ].filter((section) => section.items.length > 0);
  if (sections.length === 0) sections.push({ key: 'finished', title: t('dashboard.mobile.completed'), items: [] });
  return (
    <div className="trek-dash trek-dash-shell" style={{ '--nav-h': '0px' } as React.CSSProperties}>
      <div className="trek-dash-scroll">
        <main className="page" data-no-sidebar="true">
          <div className="page-main">
            {loadError && (
              <div className="dash-error" role="alert">
                <span className="dash-error-txt">{t('dashboard.loadErrorBanner')}</span>
              </div>
            )}
            {sections.map((section, index) => (
              <section key={section.key} aria-label={section.title}>
                {index > 0 && <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '28px 0 0' }} />}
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
                  {index === 0 ? (
                    <h1 className={HEADING}>{section.title}</h1>
                  ) : (
                    <h2 className={HEADING}>{section.title}</h2>
                  )}
                  {index === 0 && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={signIn}
                      style={{ flexShrink: 0, whiteSpace: 'nowrap', padding: '9px 14px' }}
                    >
                      <LogIn size={16} /> {t('login.signIn')}
                    </button>
                  )}
                </div>
                <div className="trips">
                  {section.items.map((trip) => (
                    <AnonymousTripCard key={trip.id} trip={trip} locale={locale} onOpen={() => openTrip(trip)} />
                  ))}
                  {isLoading && index === sections.length - 1 && (
                    <>
                      <TripCardSkeleton />
                      <TripCardSkeleton />
                      <TripCardSkeleton />
                    </>
                  )}
                </div>
              </section>
            ))}
            {!isLoading && !loadError && trips.length === 0 && (
              <div className="trips-empty">
                <EmptyState scene="dashboard" title={t('trips.anonymous.empty')} />
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
