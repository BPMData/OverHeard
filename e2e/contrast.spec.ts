import { expect, test, type Page } from '@playwright/test';
import { THEME_STORAGE_KEY } from '../src/app/useTheme';
import { STUDENT_PREFS_STORAGE_KEY } from '../src/rooms/studentPrefs';
import { contrastProbe, type ContrastFinding } from './support/contrastProbe';
import { desktopViews, openApp, openStudentRoom, phoneViews } from './support/views';

// Readability checks: every view, in the dark and the light theme, looking for text whose color is
// too close to the color behind it. This is the "black text on a black background" bug: one style
// sets the text color, another sets the background (a page-wide rule, a toolbar's rule, the dark
// theme), and nobody sees the two together until a menu opens. Each choice in every dropdown is
// checked as Chrome draws the open list, since a test can't open a real dropdown and look at it.
//
// 3:1 is the floor: below it text is hard to read for anyone (black on black is 1:1, and the
// guideline for body text is 4.5:1). There is no list of known problems: fix what this finds.

const MIN_RATIO = 3;

type Views = Record<string, (page: Page) => Promise<void>>;

async function replayTour(page: Page, kind: 'teacher' | 'student') {
  await page.evaluate(
    (k) =>
      window.dispatchEvent(new CustomEvent('overheard:tour-replay', { detail: { kind: k, afterModalClose: false } })),
    kind
  );
  await expect(page.locator('[role="dialog"][aria-label]').last()).toBeVisible();
}

const extraDesktop: Views = {
  'student-settings': async (page) => {
    await openStudentRoom(page);
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  },
  'student-paste-text': async (page) => {
    await openStudentRoom(page);
    await page.getByRole('button', { name: 'Paste text', exact: true }).first().click();
    await expect(page.getByText('Paste text to translate').first()).toBeVisible();
  },
  'teacher-tour': async (page) => {
    await desktopViews.columns(page);
    await replayTour(page, 'teacher');
  },
  'student-tour': async (page) => {
    await openStudentRoom(page);
    await replayTour(page, 'student');
  },
};
const extraPhone: Views = {
  'teacher-tour': async (page) => {
    await openApp(page);
    await replayTour(page, 'teacher');
  },
  'student-tour': async (page) => {
    await openStudentRoom(page);
    await replayTour(page, 'student');
  },
};

const sizes: { name: string; width: number; height: number; phone?: boolean; views: Views }[] = [
  { name: 'desktop-1280', width: 1280, height: 800, views: { ...desktopViews, ...extraDesktop } },
  { name: 'phone-360', width: 360, height: 780, phone: true, views: { ...phoneViews, ...extraPhone } },
];

const line = (f: ContrastFinding) => `${f.kind} | ${f.label}  (${f.ratio}:1, ${f.detail})`;

for (const theme of ['dark', 'light'] as const) {
  for (const size of sizes) {
    test.describe(`${theme} ${size.name}`, () => {
      test.use({
        viewport: { width: size.width, height: size.height },
        isMobile: !!size.phone,
        hasTouch: !!size.phone,
      });
      test.beforeEach(async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.addInitScript(
          ([themeKey, studentKey, dark]) => {
            localStorage.setItem(themeKey, dark ? 'dark' : 'light');
            let prefs: Record<string, unknown> = {};
            try {
              prefs = JSON.parse(localStorage.getItem(studentKey) || '{}') ?? {};
            } catch {
              prefs = {};
            }
            localStorage.setItem(studentKey, JSON.stringify({ ...prefs, isDark: dark }));
          },
          [THEME_STORAGE_KEY, STUDENT_PREFS_STORAGE_KEY, theme === 'dark'] as const
        );
      });

      for (const [view, open] of Object.entries(size.views)) {
        test(`${view} is readable`, async ({ page }) => {
          await open(page);
          await page.evaluate(() => document.fonts.ready.then(() => undefined));
          await page.waitForTimeout(250);
          // The page really is in the theme under test
          expect(await page.evaluate(() => document.documentElement.classList.contains('dark'))).toBe(theme === 'dark');
          const findings = await page.evaluate(contrastProbe, MIN_RATIO);
          expect(findings.map(line), `Hard-to-read text in ${view} (${theme} theme, ${size.name})`).toEqual([]);
        });
      }
    });
  }
}
