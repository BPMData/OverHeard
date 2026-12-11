import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { pageTextFor, type TranslatedPageLanguage } from '../src/rooms/pageText';
import { STUDENT_PREFS_STORAGE_KEY } from '../src/rooms/studentPrefs';
import { layoutProbe, type LayoutFinding, type ProbeAction } from './support/layoutProbe';
import { desktopViews, openStudentRoom, phoneViews } from './support/views';

// Translated-UI layout checks. Each view is opened in English, then its words are swapped in
// place for longer and shorter "pseudo" text (see support/layoutProbe.ts) to find buttons and
// labels that would be cut off, spill out, wrap, overlap, run off the screen or shrink too
// small once the teacher page is translated. The student page, which already has Spanish and
// Portuguese, is also checked in those real languages.
//
// Errors fail the test unless e2e/i18n-layout-known.txt lists them: that file is today's to-do
// list, so only new problems fail. Warnings are only reported. Screenshots (problems outlined in
// red) and a report go to i18n-layout/; `node scripts/i18n-layout-report.ts` builds the report.
//
// Run with: npm run test:layout

// Every test here stands alone, so they can share out across workers (Playwright otherwise keeps
// one file's tests on one worker, one after another)
test.describe.configure({ mode: 'parallel' });

const OUT = 'i18n-layout';
const KNOWN = new Set(
  readFileSync('e2e/i18n-layout-known.txt', 'utf8')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
);
const REAL_LANGUAGES: TranslatedPageLanguage[] = ['es', 'pt'];
// Teacher-page translations (src/i18n/locales), each checked at the two tightest sizes
const UI_LANGUAGES = readdirSync('src/i18n/locales')
  .filter((file) => file.endsWith('.ts'))
  .map((file) => file.replace(/\.ts$/, ''))
  .sort();
const UI_LANGUAGE_SIZES = new Set(['tablet-1024', 'phone-360']);
const STUDENT_VIEWS = new Set(['student', 'student-settings']);

type Views = Record<string, (page: Page) => Promise<void>>;
const sizes: { name: string; width: number; height: number; phone?: boolean; views: Views }[] = [
  { name: 'desktop-1536', width: 1536, height: 864, views: desktopViews },
  { name: 'desktop-1280', width: 1280, height: 800, views: desktopViews },
  { name: 'tablet-1024', width: 1024, height: 768, views: desktopViews },
  { name: 'phone-360', width: 360, height: 780, phone: true, views: phoneViews },
];

const probe = (page: Page, action: ProbeAction) => page.evaluate(layoutProbe, action);

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.waitForTimeout(150);
}

async function shot(page: Page, name: string) {
  mkdirSync(`${OUT}/shots`, { recursive: true });
  await page.addStyleTag({
    content: '[data-oh-layout-flag]{outline:3px solid #e11d48 !important;outline-offset:-2px !important}',
  });
  await page.screenshot({ path: `${OUT}/shots/${name}.png` });
}

/** Switches the teacher page's words in place (see src/i18n/uiLanguage.ts) and waits for them */
async function switchUiLanguage(page: Page, lang: string) {
  await page.evaluate((code) => window.dispatchEvent(new CustomEvent('overheard:ui-language', { detail: code })), lang);
  await page.waitForFunction((code) => document.documentElement.lang === code, lang);
}

/** One line per finding, the form e2e/i18n-layout-known.txt uses */
const keyOf = (size: string, view: string, pass: string, f: LayoutFinding) =>
  `${size} | ${view} | ${pass} | ${f.kind} | ${f.label}`;

class Results {
  lines: { key: string; severity: string; detail: string; count: number }[] = [];
  size: string;
  view: string;
  constructor(size: string, view: string) {
    this.size = size;
    this.view = view;
  }
  add(pass: string, findings: LayoutFinding[] | null, view = this.view) {
    for (const f of findings ?? []) {
      this.lines.push({ key: keyOf(this.size, view, pass, f), severity: f.severity, detail: f.detail, count: f.count });
    }
  }
  /** Saves everything for the report, then fails on errors the known list doesn't have */
  finish(file: string) {
    mkdirSync(`${OUT}/findings`, { recursive: true });
    writeFileSync(`${OUT}/findings/${file}.json`, JSON.stringify(this.lines, null, 1));
    const fresh = this.lines
      .filter((line) => line.severity === 'error' && !KNOWN.has(line.key))
      .map((line) => `${line.key}  (${line.detail})`);
    expect(fresh, 'New layout problems. Fix them, or add the lines to e2e/i18n-layout-known.txt').toEqual([]);
  }
}

for (const size of sizes) {
  test.describe(size.name, () => {
    test.use({
      viewport: { width: size.width, height: size.height },
      isMobile: !!size.phone,
      hasTouch: !!size.phone,
    });
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
    });

    for (const [view, open] of Object.entries(size.views)) {
      test(`${view} in longer and shorter languages`, async ({ page }) => {
        await open(page);
        await settle(page);
        const results = new Results(size.name, view);
        results.add('en', await probe(page, 'baseline'));

        await probe(page, 'pseudo-long');
        await settle(page);
        results.add('long', await probe(page, 'measure'));
        await shot(page, `${size.name}--${view}--long`);
        await probe(page, 'unflag');
        await probe(page, 'restore');

        await probe(page, 'pseudo-short');
        await settle(page);
        results.add('short', await probe(page, 'measure'));
        await shot(page, `${size.name}--${view}--short`);
        await probe(page, 'unflag');
        await probe(page, 'restore');

        // The real translations, compared with the same English baseline
        if (UI_LANGUAGE_SIZES.has(size.name) && !STUDENT_VIEWS.has(view)) {
          for (const lang of UI_LANGUAGES) {
            await switchUiLanguage(page, lang);
            await settle(page);
            results.add(lang, await probe(page, 'measure'));
            await shot(page, `${size.name}--${view}--${lang}`);
            await probe(page, 'unflag');
          }
          await switchUiLanguage(page, 'en');
        }

        results.finish(`${size.name}--${view}`);
      });
    }

    for (const lang of REAL_LANGUAGES) {
      test(`student page in ${lang}`, async ({ page }) => {
        const words = pageTextFor(lang);
        // The caption language decides which page language the switch offers
        await page.addInitScript(
          ([key, language]) => {
            if (!sessionStorage.getItem('oh-layout-prefs')) {
              localStorage.setItem(key, JSON.stringify({ language }));
              sessionStorage.setItem('oh-layout-prefs', '1');
            }
          },
          [STUDENT_PREFS_STORAGE_KEY, lang]
        );
        await openStudentRoom(page);
        await settle(page);
        const results = new Results(size.name, 'student');
        results.add('en', await probe(page, 'baseline'));

        if (size.phone) {
          await page.getByRole('button', { name: 'Settings', exact: true }).click();
          await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
          await settle(page);
          results.add('en', await probe(page, 'baseline'), 'student-settings');
          await page.getByRole('button', { name: words.t('pageInThisLanguage') }).click();
          await expect(page.getByRole('dialog', { name: words.t('settings') })).toBeVisible();
          await settle(page);
          results.add(lang, await probe(page, 'measure'), 'student-settings');
          await shot(page, `${size.name}--student-settings--${lang}`);
          await probe(page, 'unflag');
          await page.getByRole('button', { name: words.t('closeSettings') }).click();
          await expect(page.getByRole('dialog', { name: words.t('settings') })).toBeHidden();
        } else {
          await page.getByRole('button', { name: words.t('pageInThisLanguage') }).click();
          await expect(page.getByText(words.t('leaveRoom')).first()).toBeVisible();
        }
        await settle(page);
        results.add(lang, await probe(page, 'measure'));
        await shot(page, `${size.name}--student--${lang}`);
        results.finish(`${size.name}--student--${lang}`);
      });
    }
  });
}
