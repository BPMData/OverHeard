import { Smartphone } from 'lucide-react';
import { ENGLISH_PAGE, type PageText } from '../rooms/pageText';
import { savePhoneLayoutChoice, usePhoneLayoutState } from './usePhoneLayout';

/** On a phone that chose the full layout, a way back to the phone layout */
export function PhoneLayoutReturn({
  className = '',
  page: { t } = ENGLISH_PAGE,
}: {
  className?: string;
  page?: PageText;
}) {
  const { phoneSized, full } = usePhoneLayoutState();
  if (!phoneSized || !full) return null;
  return (
    <button
      type="button"
      className={`inline-flex items-center gap-1.5 ${className}`}
      onClick={() => savePhoneLayoutChoice('auto')}
      title={t('phoneLayoutTip')}
    >
      <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
      <span>{t('phoneLayout')}</span>
    </button>
  );
}
