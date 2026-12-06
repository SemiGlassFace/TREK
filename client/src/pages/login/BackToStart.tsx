import { ArrowLeft } from 'lucide-react';
import React from 'react';
import { Link } from 'react-router';

import { useTranslation } from '../../i18n';

// The corner opposite the language menu, under the same insets (see languageCorner.ts).
const START_CORNER_CLASS =
  'absolute z-10 top-[calc(max(env(safe-area-inset-top,0px),var(--trek-native-safe-top,0px))+16px)] ' +
  'start-[calc(16px+max(env(safe-area-inset-left,0px),var(--trek-native-safe-left,0px)))] ' +
  'rtl:start-[calc(16px+max(env(safe-area-inset-right,0px),var(--trek-native-safe-right,0px)))]';

/**
 * The way back from the sign-in form to the start page, which a visitor without a session
 * sees as the list of finished public trips.
 */
export default function BackToStart(): React.ReactElement {
  const { t } = useTranslation();
  return (
    <div className={START_CORNER_CLASS}>
      <Link
        to="/"
        className="flex items-center gap-1.5 rounded-full bg-surface-secondary px-3 py-1.5 text-body font-medium text-content no-underline"
      >
        <ArrowLeft size={14} className="rtl:rotate-180" /> {t('common.back')}
      </Link>
    </div>
  );
}
