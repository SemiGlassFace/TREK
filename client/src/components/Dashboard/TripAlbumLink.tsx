import { Camera } from 'lucide-react';
import React from 'react';
import { useTranslation } from '../../i18n';
import '../../styles/tripAlbum.css';
import { isHttpUrl } from '../../utils/isHttpUrl';

/**
 * Where the link sits: a grey camera circle in the corner of a trip's card on the
 * dashboard, or a pill in the planner's top bar beside the trip's name and Settings.
 */
export type TripAlbumVariant = 'card' | 'bar' | 'hero' | 'phone';

const CLASS_OF: Record<TripAlbumVariant, string> = {
  card: 'trip-action-btn trip-album-btn',
  // Inside the hero's and the phone cover's own tool rows, which place and size it.
  hero: 'hero-tool',
  phone: '',
  bar: 'inline-flex flex-none items-center gap-1.5 trip-album-fill rounded-full py-1 ps-2 pe-3 shadow-sm transition-[filter] hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent',
};

/**
 * The link to the photo album the owner pasted into the Edit trip panel, opened in a new
 * tab. Renders nothing without a link, so a trip with no album looks as it always did.
 * The URL is validated as http(s) by the server's request schema; the check here keeps
 * anything else from ever becoming an href.
 */
export function TripAlbumLink({
  url,
  variant,
  className,
}: {
  url?: string | null;
  variant: TripAlbumVariant;
  /** Added to the variant's own classes; the phone cover passes the look of its other tools. */
  className?: string;
}): React.ReactElement | null {
  const { t } = useTranslation();
  if (!url || !isHttpUrl(url)) return null;
  const label = t('dashboard.openAlbum');
  const bar = variant === 'bar';
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={`${CLASS_OF[variant]} ${className ?? ''}`.trim()}
      aria-label={label}
      title={label}
      // The card behind it opens the trip on click.
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <Camera
        className={bar ? 'h-4 w-4 flex-none' : undefined}
        size={bar ? undefined : variant === 'phone' ? 16 : 17}
        strokeWidth={2.2}
        aria-hidden="true"
      />
      {bar && <span className="text-caption font-semibold">{t('dashboard.albumShort')}</span>}
    </a>
  );
}
