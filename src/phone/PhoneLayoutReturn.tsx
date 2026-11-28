import { Smartphone } from 'lucide-react';
import { savePhoneLayoutChoice, usePhoneLayoutState } from './usePhoneLayout';

/** On a phone that chose the full layout, a way back to the phone layout */
export function PhoneLayoutReturn({ className = '' }: { className?: string }) {
  const { phoneSized, full } = usePhoneLayoutState();
  if (!phoneSized || !full) return null;
  return (
    <button
      type="button"
      className={`inline-flex items-center gap-1.5 ${className}`}
      onClick={() => savePhoneLayoutChoice('auto')}
      title="Go back to the simple captions layout for phones"
    >
      <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
      <span>Phone layout</span>
    </button>
  );
}
