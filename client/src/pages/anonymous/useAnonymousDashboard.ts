import type { AnonymousTrip } from '@trek/shared';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from '../../i18n';
import { tripPublicRepo } from '../../repo/tripPublicRepo';

/**
 * The start page of a visitor who is not signed in: finished trips whose owners opened
 * them to anyone, and nothing else (no atlas, totals, archive, sidebar or join button).
 * A trip opens only through its public link; without one the tile is not clickable.
 */
export function useAnonymousDashboard() {
  const { t, locale } = useTranslation();
  const navigate = useNavigate();
  const [trips, setTrips] = useState<AnonymousTrip[]>([]);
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

  const openTrip = (trip: AnonymousTrip) => {
    if (trip.share_token) navigate(`/shared/${trip.share_token}`);
  };
  const signIn = () => navigate('/login');

  return { t, locale, trips, isLoading, loadError, openTrip, signIn };
}
