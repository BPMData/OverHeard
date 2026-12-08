import React, { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';

interface SettingsSectionProps {
  title: string;
  icon: React.ReactNode;
  isDark: boolean;
  /** Open when Settings opens (default: closed, so Settings starts short) */
  defaultOpen?: boolean;
  children: React.ReactNode;
}

/**
 * A big Settings section that opens and closes from its heading. Closed sections don't render
 * their contents, so nothing in them (e.g. measuring storage) runs until it's opened.
 */
export const SettingsSection: React.FC<SettingsSectionProps> = ({
  title,
  icon,
  isDark,
  defaultOpen = false,
  children,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  return (
    <section className={`pt-5 border-t space-y-3 ${isDark ? 'border-[#1E293B]' : 'border-slate-200'}`}>
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((value) => !value)}
          className={`oh-btn w-full flex items-center gap-2 font-semibold text-sm text-left rounded-[2px] px-1 py-1 -mx-1 transition-colors ${
            isDark ? 'hover:bg-slate-800' : 'hover:bg-[#EDF2F7]'
          }`}
        >
          {icon}
          <span className="flex-1 min-w-0">{title}</span>
          <ChevronDown
            className={`w-4 h-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''} ${
              isDark ? 'text-[#94A3B8]' : 'text-slate-600'
            }`}
            aria-hidden="true"
          />
        </button>
      </h3>
      {open && (
        <div id={bodyId} className="space-y-3">
          {children}
        </div>
      )}
    </section>
  );
};
