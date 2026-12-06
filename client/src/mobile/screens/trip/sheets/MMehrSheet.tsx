import { Settings2, Sparkles, UserPlus, X } from 'lucide-react'
import { useState } from 'react'
import MSheet from '../../../components/MSheet'
import MMenuRow from '../../../components/MMenuRow'
import { edgeFadeClass, useEdgeFade } from '../../../components/useEdgeFade'
import type { MTripSheetsProps } from '../MTripShell'
import { dockTabIds } from '../dockTabs'
import { useIsWide } from '../../../../hooks/sizeClass'
import { useTranslation } from '../../../../i18n'
import { useAssistantAsk } from '../../../../components/Assistant/useAssistantAsk'
import { useAssistantHints } from '../../../../components/Assistant/useAssistantHints'

export default function MMehrSheet({ planner, shell }: MTripSheetsProps) {
  const { t } = useTranslation()
  const open = shell.sheet?.id === 'mehr'
  const assistant = useAssistantAsk(planner.tripId)
  const hints = useAssistantHints(planner.tripId, { withStays: false })
  const [list, setList] = useState<HTMLDivElement | null>(null)
  const fade = useEdgeFade(list, 'y')

  const mobileTabs = planner.TRIP_TABS.filter(tab => !tab.desktopOnly)
  const wide = useIsWide()
  const docked = dockTabIds(new Set(mobileTabs.map(tab => tab.id)))
  const overflowTabs = wide ? [] : mobileTabs.filter(tab => !docked.has(tab.id))

  // A visitor of someone else's public trip has no roster to manage: their one action is
  // asking the owner to add them, or taking that request back.
  const join = planner.tripJoin
  const pending = join.joinStatus === 'pending'

  return (
    <MSheet open={open} covered={!open} onClose={shell.closeSheet} variant="bottom" dimTransparent wideWidth="compact" wideAnchor="rail-foot" ariaLabel={t('mobileTrip.more')}>
      <div ref={setList} className={`min-h-0 divide-y divide-[color:var(--m-rowbr)] overflow-y-auto overscroll-contain px-2 py-2 ${edgeFadeClass(fade, 'y')}`}>
        {overflowTabs.map(tab => (
          <MMenuRow
            key={tab.id}
            icon={tab.icon}
            label={tab.label}
            disabled={!open}
            onClick={() => {
              shell.closeSheet()
              shell.setTrTab(tab.id)
            }}
          />
        ))}
        {assistant.available && (
          <MMenuRow
            icon={Sparkles}
            label={t('assistant.mobile.tile')}
            value={hints.unseenWarn > 0 ? hints.unseenWarn : undefined}
            valueLabel={t('assistant.mobile.tileHints', { count: hints.unseenWarn })}
            disabled={!open}
            onClick={() => {
              shell.closeSheet()
              hints.markWarnsSeen()
              assistant.open()
            }}
          />
        )}
        {join.readOnly ? (
          <MMenuRow
            icon={pending ? X : UserPlus}
            label={pending ? t('trips.joinRequests.cancel') : t('trips.joinRequests.request')}
            disabled={!open}
            onClick={() => {
              shell.closeSheet()
              void (pending ? join.cancelJoin() : join.requestJoin())
            }}
          />
        ) : (
          <MMenuRow
            icon={Settings2}
            label={t('trip.settings.title')}
            disabled={!open}
            onClick={() => shell.openSheet('members')}
          />
        )}
      </div>
    </MSheet>
  )
}
