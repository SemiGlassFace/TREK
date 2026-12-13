import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { server } from '../../tests/helpers/msw/server';
import { render, screen, waitFor } from '../../tests/helpers/render';
import AnonymousDashboardPage from './AnonymousDashboardPage';

const navigate = vi.fn();
vi.mock('react-router', async (orig) => ({
  ...(await orig<typeof import('react-router')>()),
  useNavigate: () => navigate,
}));

const tile = (over: Record<string, unknown>) => ({
  id: 1,
  title: 'Iceland',
  description: null,
  start_date: '2020-01-01',
  end_date: '2020-01-03',
  cover_image: null,
  album_url: null,
  cover_position: null,
  share_token: null,
  day_count: 3,
  place_count: 5,
  finished: true,
  ...over,
});
const STATS = { countries: ['PL', 'ES'], totalTrips: 186, totalDays: 995, totalPlaces: 986, totalDistanceKm: 279400 };
const serve = (trips: unknown[], stats: typeof STATS | null = null) =>
  server.use(
    http.get('/api/anonymous-trips', () => HttpResponse.json({ trips })),
    http.get('/api/anonymous-trips/stats', () => HttpResponse.json({ stats }))
  );

// FE-PAGE-ANON-001 onwards

describe('AnonymousDashboardPage', () => {
  beforeEach(() => navigate.mockReset());

  it('FE-PAGE-ANON-001: lists the finished trips with no owner tools, join button, atlas or archive', async () => {
    serve([tile({ id: 1, title: 'Iceland', share_token: 'abc' })]);
    render(<AnonymousDashboardPage />);
    expect(await screen.findByText('Iceland')).toBeInTheDocument();
    for (const name of [/Request to Join/, /Delete/, /Edit/, /Archive/]) {
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
    }
    expect(screen.queryByText(/Countries/i)).not.toBeInTheDocument();
  });

  it('FE-PAGE-ANON-002: a trip with a public link opens through it', async () => {
    serve([tile({ share_token: 'tok-1' })]);
    render(<AnonymousDashboardPage />);
    await userEvent.click(await screen.findByRole('button', { name: /Iceland/ }));
    expect(navigate).toHaveBeenCalledWith('/shared/tok-1');
  });

  it('FE-PAGE-ANON-003: a trip without a link is not a button and goes nowhere', async () => {
    serve([tile({ share_token: null })]);
    render(<AnonymousDashboardPage />);
    const title = await screen.findByText('Iceland');
    await userEvent.click(title);
    expect(screen.queryByRole('button', { name: /Iceland/ })).not.toBeInTheDocument();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('FE-PAGE-ANON-004: says so when there are no public trips, and signing in goes to /login', async () => {
    serve([]);
    render(<AnonymousDashboardPage />);
    expect(await screen.findByText('No public trips yet.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Sign In/ }));
    expect(navigate).toHaveBeenCalledWith('/login');
  });

  it('FE-PAGE-ANON-005: a failed load shows the error banner instead of an empty list', async () => {
    server.use(http.get('/api/anonymous-trips', () => HttpResponse.json({ error: 'x' }, { status: 500 })));
    render(<AnonymousDashboardPage />);
    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
    expect(screen.queryByText('No public trips yet.')).not.toBeInTheDocument();
  });

  it('FE-PAGE-ANON-004: the trips to come and the finished ones share the page, split by a line', async () => {
    serve([
      tile({ id: 1, title: 'Lapland', start_date: '2999-01-01', end_date: '2999-01-03', finished: false }),
      tile({ id: 2, title: 'Iceland' }),
    ]);
    render(<AnonymousDashboardPage />);
    await screen.findByText('Lapland');
    const planned = screen.getByRole('region', { name: 'Planned' });
    const finished = screen.getByRole('region', { name: 'Completed' });
    expect(planned).toHaveTextContent('Lapland');
    expect(planned).not.toHaveTextContent('Iceland');
    expect(finished).toHaveTextContent('Iceland');
    expect(finished.querySelector('hr')).toBeInTheDocument();
    expect(planned.querySelector('hr')).not.toBeInTheDocument();
    // One sign-in button for the page, beside the first heading.
    expect(screen.getAllByRole('button', { name: /Sign In/i })).toHaveLength(1);
  });

  it('FE-PAGE-ANON-005: with only one kind of trip there is one section and no line', async () => {
    serve([tile({ id: 1, title: 'Lapland', start_date: '2999-01-01', end_date: '2999-01-03', finished: false })]);
    render(<AnonymousDashboardPage />);
    await screen.findByText('Lapland');
    expect(screen.getAllByRole('region')).toHaveLength(1);
    expect(screen.queryByRole('separator')).not.toBeInTheDocument();
    expect(document.querySelector('hr')).not.toBeInTheDocument();
  });

  it('FE-PAGE-ANON-006: the totals stand between the trips to come and the finished ones', async () => {
    serve(
      [
        tile({ id: 1, title: 'Lapland', start_date: '2999-01-01', end_date: '2999-01-03', finished: false }),
        tile({ id: 2, title: 'Iceland' }),
      ],
      STATS
    );
    render(<AnonymousDashboardPage />);
    const total = await screen.findByText('186');
    const after = Node.DOCUMENT_POSITION_FOLLOWING;
    expect(screen.getByRole('region', { name: 'Planned' }).compareDocumentPosition(total) & after).toBeTruthy();
    expect(total.compareDocumentPosition(screen.getByRole('region', { name: 'Completed' })) & after).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1, name: 'My Trips' })).toBeInTheDocument();
    expect(screen.getByAltText('TREK')).toHaveAttribute('src', '/logo-dark.svg');
  });

  it('FE-PAGE-ANON-007: the theme button switches and remembers the choice', async () => {
    serve([]);
    render(<AnonymousDashboardPage />);
    await userEvent.click(await screen.findByRole('button', { name: /dark mode/i }));
    expect(localStorage.getItem('trek_guest_dark_mode')).toBe('dark');
    // App turns the setting into the .dark class; the page follows the class.
    document.documentElement.classList.add('dark');
    await waitFor(() => expect(screen.getByAltText('TREK')).toHaveAttribute('src', '/logo-light.svg'));
    await userEvent.click(screen.getByRole('button', { name: /light mode/i }));
    expect(localStorage.getItem('trek_guest_dark_mode')).toBe('light');
    document.documentElement.classList.remove('dark');
  });
});
