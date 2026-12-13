import type { AnonymousTrip, AnonymousTripStats } from '@trek/shared';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useIsDark } from '../../hooks/useIsDark';
import { useTranslation } from '../../i18n';
import { tripPublicRepo } from '../../repo/tripPublicRepo';
import { GUEST_DARK_MODE_KEY, useSettingsStore } from '../../store/settingsStore';

/**
 * The start page of a visitor who is not signed in: the trips, to come and finished, whose
 * owners opened them to anyone, and nothing else plus the totals of the
 * account behind them (no archive, sidebar or join button).
 * A trip opens only through its public link; without one the tile is not clickable.
 */
export function useAnonymousDashboard() {
  const { t, locale } = useTranslation();
  const navigate = useNavigate();
  const [trips, setTrips] = useState<AnonymousTrip[]>([]);
  const [stats, setStats] = useState<AnonymousTripStats | null>(null);
  const setDarkModeLocal = useSettingsStore((s) => s.setDarkModeLocal);
  const dark = useIsDark();
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    tripPublicRepo
      .listAnonymous()
      .then((list) => {
        if (!cancelled) setTrips(list);
      })
      .catch(() => {
        if (!cancelled) setLoadError(true);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Apart from the list: without the totals the page is still whole, so their failure only leaves them out.
  useEffect(() => {
    let cancelled = false;
    void tripPublicRepo.anonymousStats().then(
      (answer) => {
        if (!cancelled) setStats(answer);
      },
      () => {
        if (!cancelled) setStats(null);
      }
    );
    return () => {
      cancelled = true;
    };
  }, []);

  // The visitor's own choice from an earlier visit.
  useEffect(() => {
    const saved = localStorage.getItem(GUEST_DARK_MODE_KEY);
    if (saved) setDarkModeLocal(saved === 'dark');
  }, [setDarkModeLocal]);

  const toggleDark = () => setDarkModeLocal(!dark);

  const openTrip = (trip: AnonymousTrip) => {
    if (trip.share_token) navigate(`/shared/${trip.share_token}`);
  };
  const signIn = () => navigate('/login');

  // The server sends the ones to come first and says which are finished; one list, two sections.
  const planned = trips.filter((trip) => !trip.finished);
  const finished = trips.filter((trip) => trip.finished);

  return { t, locale, trips, stats, planned, finished, dark, toggleDark, isLoading, loadError, openTrip, signIn };
}
