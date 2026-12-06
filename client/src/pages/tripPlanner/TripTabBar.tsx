import { TripAlbumLink } from '../../components/Dashboard/TripAlbumLink';
import SlidingTabs, { TabLabel, type SlidingTab } from '../../components/shared/SlidingTabs';

type TripTab = { id: string; label: string; shortLabel?: string; icon?: SlidingTab<string>['icon'] };

/** The row of trip tabs under the navbar, with the trip's photo album link at its start. */
export function TripTabBar({
  tabs,
  activeTab,
  onChange,
  albumUrl,
}: {
  tabs: readonly TripTab[];
  activeTab: string;
  onChange: (id: string) => void;
  albumUrl?: string | null;
}) {
  return (
    <div
      className="border-b border-edge-faint bg-surface-elevated"
      style={{
        position: 'fixed',
        top: 'var(--nav-h)',
        insetInline: 0,
        zIndex: 40,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '0 12px',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        height: 44,
      }}
    >
      <div style={{ position: 'absolute', insetInlineStart: 12, top: '50%', transform: 'translateY(-50%)' }}>
        <TripAlbumLink url={albumUrl} variant="bar" />
      </div>
      <SlidingTabs
        tabs={tabs.map((tab) => ({
          id: tab.id,
          label: <TabLabel label={tab.label} short={tab.shortLabel} />,
          // An abbreviated label gives its full name to assistive tech, not to a tooltip under the cursor.
          ariaLabel: tab.label,
          icon: tab.icon,
        }))}
        activeTab={activeTab}
        onChange={onChange}
      />
    </div>
  );
}
