import type { PageText } from '../rooms/pageText';
import type { TourLabels, TourStep } from './GuidedTour';

/**
 * The student page's tour, in the page's own language, in Bryan's own words. Steps for controls a
 * link doesn't have (Paste text on an English-only link, Ask AI before any lines arrive, the page
 * language button when the page has no translation for the student's language) are left out or
 * skipped.
 */
export function studentTourSteps(
  page: PageText,
  { englishOnly, phone }: { englishOnly: boolean; phone: boolean }
): TourStep[] {
  const { t } = page;
  const step = (id: string, target: string | undefined, title: string, body: string): TourStep => ({
    id,
    target,
    title,
    body: <p>{body}</p>,
  });
  // The phone layout keeps language, sound, pop-out and saving in its settings sheet
  const phoneSteps = new Set(['welcome', 'ask-ai', 'paste', 'phone-settings']);
  const steps = [
    step('welcome', undefined, t('tourWelcomeTitle'), t('tourWelcomeBody')),
    ...(englishOnly ? [] : [step('language', 'student-language', t('tourLanguageTitle'), t('tourLanguageBody'))]),
    step('page-language', 'student-page-language', t('tourPageLanguageTitle'), t('tourPageLanguageBody')),
    step('read', 'student-read', t('tourReadTitle'), t('tourReadBody')),
    step('ask-ai', 'ask-ai', t('tourAskAiTitle'), t('tourAskAiBody')),
    ...(englishOnly ? [] : [step('paste', 'paste', t('tourPasteTitle'), t('tourPasteBody'))]),
    step('pop-out', 'pop-out', t('tourPopOutTitle'), t('tourPopOutBody')),
    step('save', 'student-save', t('tourSaveTitle'), t('tourSaveBody')),
    step('settings', 'student-settings', t('tourSettingsTitle'), t('tourSettingsBody')),
    step('open', 'student-open', t('tourOpenTitle'), t('tourOpenBody')),
    step('phone-settings', 'phone-settings', t('tourSettingsTitle'), t('tourPhoneSettingsBody')),
  ];
  return steps.filter((s) => (phone ? phoneSteps.has(s.id) : s.id !== 'phone-settings'));
}

export function studentTourLabels(page: PageText): TourLabels {
  const { t } = page;
  return {
    next: t('tourNext'),
    back: t('tourBack'),
    done: t('tourDone'),
    skip: t('tourSkip'),
    stepNumber: (step) => t('tourStep', { step }),
    name: t('tourName'),
  };
}
