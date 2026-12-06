import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '../../../tests/helpers/render';
import { TripAlbumLink } from './TripAlbumLink';

// FE-COMP-ALBUMLINK-001 onwards

describe('TripAlbumLink', () => {
  it('FE-COMP-ALBUMLINK-001: renders nothing without a link', () => {
    const { container } = render(<TripAlbumLink url={null} variant="card" />);
    expect(container).toBeEmptyDOMElement();
    const empty = render(<TripAlbumLink url="" variant="card" />);
    expect(empty.container).toBeEmptyDOMElement();
  });

  it('FE-COMP-ALBUMLINK-002: is a link that opens the album in a new tab without handing over the opener', () => {
    render(<TripAlbumLink url="https://photos.example.com/a/1" variant="card" />);
    const link = screen.getByRole('link', { name: 'Open photo album' });
    expect(link).toHaveAttribute('href', 'https://photos.example.com/a/1');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
    expect(link).toHaveClass('trip-album-btn', 'trip-action-btn');
    expect(link).toHaveAccessibleName(/album/i);
  });

  it('FE-COMP-ALBUMLINK-003: a link that is not http(s) is never rendered as an href', () => {
    for (const bad of ['javascript:alert(1)', 'data:text/html,x', '//host/a', 'photos.example.com']) {
      const { container, unmount } = render(<TripAlbumLink url={bad} variant="bar" />);
      expect(container).toBeEmptyDOMElement();
      unmount();
    }
  });

  it('FE-COMP-ALBUMLINK-004: clicking it does not reach the card behind it', () => {
    const onCard = vi.fn();
    render(
      <div onClick={onCard}>
        <TripAlbumLink url="https://photos.example.com/a/1" variant="bar" />
      </div>
    );
    fireEvent.click(screen.getByRole('link'));
    expect(onCard).not.toHaveBeenCalled();
  });
});
