import { LogIn, Moon, Sun } from 'lucide-react';
import React from 'react';
import { AnonymousTripCard } from '../components/Dashboard/AnonymousTripCard';
import { AtlasStats } from '../components/Dashboard/AtlasStats';
import EmptyState from '../components/shared/EmptyState';
import { TripCardSkeleton } from '../components/shared/Skeleton';
import '../styles/dashboard.css';
import '../styles/publicStart.css';
import { useAnonymousDashboard } from './anonymous/useAnonymousDashboard';

const HEADING = 'm-0 text-title font-semibold text-content';

/** What a visitor without a session lands on instead of the sign-in form. */
export default function AnonymousDashboardPage(): React.ReactElement {
  const { t, locale, trips, stats, planned, finished, dark, toggleDark, isLoading, loadError, openTrip, signIn } =
    useAnonymousDashboard();
  const themeLabel = dark ? t('nav.lightMode') : t('nav.darkMode');
  // The trips to come, then the finished ones under a dividing line; a section nobody has filled is left out.
  const sections = [
    { key: 'planned', title: t('dashboard.filter.planned'), items: planned },
    { key: 'finished', title: t('dashboard.mobile.completed'), items: finished },
  ].filter((section) => section.items.length > 0);
  if (sections.length === 0) sections.push({ key: 'finished', title: t('dashboard.mobile.completed'), items: [] });
  const tiles = stats && <AtlasStats stats={stats} className="atlas-public" />;
  return (
    <div className="trek-dash trek-dash-shell" style={{ '--nav-h': '0px' } as React.CSSProperties}>
      <div className="trek-dash-scroll">
        <main className="page" data-no-sidebar="true">
          <div className="page-main">
            <header className="public-header flex items-center justify-between gap-3">
              <img src={dark ? '/logo-light.svg' : '/logo-dark.svg'} alt="TREK" className="h-5 sm:h-7" />
              <h1 className="m-0 min-w-0 flex-1 truncate text-center text-subtitle font-semibold text-content sm:text-title">
                {t('dashboard.title')}
              </h1>
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={toggleDark}
                  title={themeLabel}
                  aria-label={themeLabel}
                  style={{ padding: '9px 10px' }}
                >
                  {dark ? <Sun size={16} /> : <Moon size={16} />}
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => void signIn()}
                  aria-label={t('login.signIn')}
                  style={{ whiteSpace: 'nowrap', padding: '9px 14px' }}
                >
                  <LogIn size={16} /> <span className="hidden sm:inline">{t('login.signIn')}</span>
                </button>
              </div>
            </header>
            {loadError && (
              <div className="dash-error" role="alert">
                <span className="dash-error-txt">{t('dashboard.loadErrorBanner')}</span>
              </div>
            )}
            {sections.map((section, index) => (
              <React.Fragment key={section.key}>
                {/* The totals part the trips to come from the finished ones; with one section they follow or lead it. */}
                {section.key === 'finished' && tiles}
                <section aria-label={section.title}>
                  {index > 0 && !stats && (
                    <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '28px 0 0' }} />
                  )}
                  <div className="trips-head" style={{ margin: '18px 0' }}>
                    <h2 className={HEADING}>{section.title}</h2>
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
                {section.key === 'planned' && sections.length === 1 && tiles}
              </React.Fragment>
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
