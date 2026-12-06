import { describe, expect, it } from 'vitest';
import { render, screen } from '../../../tests/helpers/render';
import { TripVisibilityBadge, visibilityOf } from './TripVisibilityBadge';

// FE-COMP-VISBADGE-001 onwards

describe('TripVisibilityBadge', () => {
  it('FE-COMP-VISBADGE-001: reads the three levels from the dashboard row', () => {
    expect(visibilityOf({})).toBe('private');
    expect(visibilityOf({ is_public: 0, is_anonymous: 1 })).toBe('private');
    expect(visibilityOf({ is_public: 1, is_anonymous: 0 })).toBe('public');
    expect(visibilityOf({ is_public: 1, is_anonymous: 1 })).toBe('anonymous');
  });

  it('FE-COMP-VISBADGE-002: labels each level for assistive technology and the tooltip', () => {
    const cases = [
      [{}, 'Private trip'],
      [{ is_public: 1 }, 'Visible to signed-in users'],
      [{ is_public: 1, is_anonymous: 1 }, 'Open to everyone'],
    ] as const;
    for (const [trip, name] of cases) {
      const { unmount } = render(<TripVisibilityBadge trip={trip} variant="card" />);
      const badge = screen.getByRole('img', { name });
      expect(badge).toHaveAttribute('title', name);
      unmount();
    }
  });

  it('FE-COMP-VISBADGE-003: is a plain label, never a button or a link', () => {
    render(<TripVisibilityBadge trip={{ is_public: 1 }} variant="hero" />);
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it("FE-COMP-VISBADGE-004: steps aside for the album link and stays off somebody else's public trip", () => {
    const { unmount } = render(<TripVisibilityBadge trip={{}} variant="card" afterAlbum />);
    expect(screen.getByRole('img')).toHaveClass('trip-visibility-after-album');
    unmount();
    const { container } = render(<TripVisibilityBadge trip={{ is_public: 1, is_viewer: 1 }} variant="card" />);
    expect(container).toBeEmptyDOMElement();
  });
});
