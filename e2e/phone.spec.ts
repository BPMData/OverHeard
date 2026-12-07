import { appendFileSync, mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

// Phone-sized checks for the captions-first phone layout. Each phone view must fit the screen
// width (no sideways scrolling). With PHONE_SHOTS=1 the spec also saves a screenshot of each
// view and logs the controls that are too small to tap or stick out past the screen, for PR
// review. The `before-` views use ?layout=full, which is the layout every phone had until now.
const SHOTS = process.env.PHONE_SHOTS === '1';
const SHOT_DIR = 'phone-screenshots';

const sizes = [
  { name: 'phone-360', width: 360, height: 780 },
  { name: 'phone-390', width: 390, height: 844 },
  { name: 'phone-landscape', width: 844, height: 390 },
];

async function mockTranslation(page: Page) {
  await page.route('**/api/mt', async (route) => {
    const { text, lang } = route.request().postDataJSON();
    await route.fulfill({ json: { translation: `[${lang}] ${text}`, provider: 'gtx', ms: 1 } });
  });
}

/** Measures what a phone user would trip over; returns the page's sideways overflow in px. */
async function check(page: Page, size: string, view: string) {
  const report = await page.evaluate(() => {
    const vw = window.innerWidth;
    const visible = (el: Element) => {
      const r = el.getBoundingClientRect();
      const s = getComputedStyle(el);
      return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
    };
    const label = (el: Element) =>
      (el.getAttribute('aria-label') || (el as HTMLElement).innerText || el.getAttribute('placeholder') || el.tagName)
        .trim()
        .replace(/\s+/g, ' ')
        .slice(0, 40);
    const controls = [...document.querySelectorAll('button, a[href], input, select, summary, textarea')].filter(
      (el) => visible(el) && !(el as HTMLInputElement).disabled
    );
    const small = controls
      .map((el) => ({ el, r: el.getBoundingClientRect() }))
      .filter(({ el, r }) => {
        const type = (el as HTMLInputElement).type;
        if (type === 'checkbox' || type === 'radio') return false;
        return r.height < 36 || r.width < 36;
      })
      .map(({ el, r }) => `${label(el)} (${Math.round(r.width)}x${Math.round(r.height)})`);
    const offscreen = controls
      .filter((el) => {
        const r = el.getBoundingClientRect();
        return r.right > vw + 1 || r.left < -1;
      })
      .map(label);
    const tinyText = [...document.querySelectorAll('body *')].filter((el) => {
      if (!visible(el) || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) return false;
      return parseFloat(getComputedStyle(el).fontSize) < 12;
    }).length;
    return { overflow: document.documentElement.scrollWidth - vw, small, offscreen, tinyText };
  });
  if (SHOTS) {
    mkdirSync(SHOT_DIR, { recursive: true });
    await page.screenshot({ path: `${SHOT_DIR}/${size}-${view}.png` });
    const line =
      `[phone] ${size} ${view}: overflow=${report.overflow}px tinyText=${report.tinyText} ` +
      `offscreen=${JSON.stringify(report.offscreen)} small=${JSON.stringify(report.small)}`;
    console.log(line);
    appendFileSync(`${SHOT_DIR}/report.txt`, `${line}\n`);
  }
  return report;
}

/** Opens the teacher's gear sheet, uses it, and closes it again. */
async function inSheet(page: Page, name: string, use: () => Promise<unknown>, close = true) {
  await page.getByRole('button', { name, exact: true }).click();
  const sheet = page.getByRole('dialog', { name });
  await expect(sheet).toBeVisible();
  await use();
  if (close) await page.getByRole('button', { name: `Close ${name.toLowerCase()}` }).click();
}

async function openApp(page: Page, query = '') {
  await mockTranslation(page);
  await page.goto(`/?langs=es,pt${query}`);
  await inSheet(page, 'Settings and more', () =>
    page.getByRole('dialog', { name: 'Settings and more' }).getByRole('combobox').first().selectOption('gtx')
  );
}

async function addCaption(page: Page) {
  await inSheet(page, 'Settings and more', async () => {
    await page
      .getByPlaceholder('Type an English classroom sentence to test translation silently…')
      .fill('Today we will learn about photosynthesis.');
    await page.getByRole('button', { name: 'Translate', exact: true }).click();
  });
  await expect(page.getByText('[es] Today we will learn about photosynthesis.').first()).toBeVisible();
}

/** Presses and holds the big button until its mode wheel opens (the pointer stays down). */
async function holdMic(page: Page) {
  const mic = page.getByRole('button', { name: /Press and hold for modes/ });
  const box = (await mic.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(page.getByRole('menuitemradio', { name: 'Convo' })).toBeVisible();
}

async function chooseMode(page: Page, mode: 'Lecture' | 'Convo') {
  await inSheet(
    page,
    'Settings and more',
    () =>
      page.getByRole('dialog', { name: 'Settings and more' }).getByRole('button', { name: mode, exact: true }).click(),
    false
  );
}

async function openTwoWay(page: Page) {
  await openApp(page);
  await chooseMode(page, 'Convo');
  await expect(page.getByRole('button', { name: 'Face to face', exact: true })).toBeVisible();
}

async function openFaceToFace(page: Page) {
  await openTwoWay(page);
  await page.getByRole('button', { name: 'Face to face', exact: true }).click();
  await expect(page.getByRole('button', { name: /tap, then talk/ }).first()).toBeVisible();
}

async function openLecture(page: Page) {
  await openApp(page);
  await chooseMode(page, 'Lecture');
  await expect(page.getByRole('button', { name: 'Lecture settings and room', exact: true })).toBeVisible();
}

async function openStudentRoom(page: Page, query = '') {
  await mockTranslation(page);
  const created = await page.request.post('/api/rooms', { data: { pin: '1234' } });
  const { code, token } = await created.json();
  const put = await page.request.put(`/api/rooms/${code}`, {
    headers: { authorization: `Bearer ${token}` },
    data: {
      entries: [
        {
          id: 'one',
          english: 'Plants turn sunlight into food in their leaves.',
          timestamp: Date.now(),
          translations: { es: 'Las plantas convierten la luz del sol en alimento en sus hojas.' },
          failedLangs: {},
        },
      ],
      removedIds: [],
      selectedLangs: ['es', 'pt'],
      interim: 'This process is called photosynthesis',
      liveTranslations: {},
      isListening: true,
    },
  });
  expect(put.ok()).toBe(true);
  await page.goto(`/?room=${encodeURIComponent(code)}${query}`);
  await expect(page.getByText('Plants turn sunlight into food in their leaves.').first()).toBeVisible();
}

const views: Record<string, (page: Page) => Promise<void>> = {
  'captions-empty': (page) => openApp(page),
  captions: async (page) => {
    await openApp(page);
    await addCaption(page);
  },
  'captions-sheet': async (page) => {
    await openApp(page);
    await inSheet(page, 'Settings and more', async () => {}, false);
  },
  'mode-wheel': async (page) => {
    await openApp(page);
    await holdMic(page);
  },
  'language-pick': async (page) => {
    await openApp(page);
    await page.getByRole('button', { name: /^Translating into .*Change language$/ }).click();
    await expect(page.getByRole('dialog', { name: 'Translate into' })).toBeVisible();
  },
  'two-way': openTwoWay,
  'face-to-face': openFaceToFace,
  'two-way-sheet': async (page) => {
    await openTwoWay(page);
    await page.getByRole('button', { name: 'Conversation settings', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Conversation settings' })).toBeVisible();
  },
  lecture: openLecture,
  'lecture-lines': async (page) => {
    await openLecture(page);
    await inSheet(page, 'Lecture settings and room', async () => {
      await page.getByLabel('Type a line').fill('Plants turn sunlight into food.');
      await page.getByRole('button', { name: 'Add', exact: true }).click();
    });
    await expect(page.getByText('Plants turn sunlight into food.').first()).toBeVisible();
  },
  'lecture-room': async (page) => {
    await openLecture(page);
    await page.getByRole('button', { name: 'Create room', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Create a room' })).toBeVisible();
  },
  'lecture-sheet': async (page) => {
    await openLecture(page);
    await inSheet(page, 'Lecture settings and room', async () => {}, false);
  },
  student: (page) => openStudentRoom(page),
  'student-settings': async (page) => {
    await openStudentRoom(page);
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await expect(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
  },
};

// The layout phones had until now, for side-by-side screenshots in the PR (not size-checked)
const before: Record<string, (page: Page) => Promise<void>> = {
  'before-columns': async (page) => {
    await mockTranslation(page);
    await page.goto('/?langs=es,pt&layout=full');
  },
  'before-student': (page) => openStudentRoom(page, '&layout=full'),
};

for (const size of sizes) {
  test.describe(size.name, () => {
    test.use({
      viewport: { width: size.width, height: size.height },
      isMobile: true,
      hasTouch: true,
      deviceScaleFactor: 2,
    });
    for (const [view, open] of Object.entries(views)) {
      test(`${view} fits the screen`, async ({ page }) => {
        await open(page);
        const report = await check(page, size.name, view);
        expect(report.overflow, `${view} scrolls sideways`).toBe(0);
      });
    }
    if (SHOTS) {
      for (const [view, open] of Object.entries(before)) {
        test(`${view} screenshot`, async ({ page }) => {
          await open(page);
          await check(page, size.name, view);
        });
      }
    }
  });
}

test.describe('phone gestures', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('keyboard focus stays in settings and Escape closes the active dialog', async ({ page }) => {
    await page.goto('/');
    const opener = page.getByRole('button', { name: 'Settings and more', exact: true });
    await opener.press('Enter');
    const sheet = page.getByRole('dialog', { name: 'Settings and more', exact: true });
    const closeSheet = sheet.getByRole('button', { name: 'Close settings and more' });
    await expect(closeSheet).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(sheet.getByRole('button', { name: 'Use the full layout on this phone' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(closeSheet).toBeFocused();

    await sheet.getByRole('button', { name: 'Choose up to 3 languages' }).click();
    const languageDialog = page.getByRole('dialog', { name: 'Target Classroom Languages' });
    await expect(languageDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(languageDialog).toBeHidden();
    await expect(sheet).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test('press, hold and slide to a mode switches to it', async ({ page }) => {
    await openApp(page);
    await holdMic(page);
    const option = (await page.getByRole('menuitemradio', { name: 'Convo' }).boundingBox())!;
    await page.mouse.move(option.x + option.width / 2, option.y + option.height / 2, { steps: 5 });
    await page.mouse.up();
    await expect(page.getByRole('button', { name: 'Face to face', exact: true })).toBeVisible();
  });

  test('Conversation opens in the normal view and Face to face is one tap each way', async ({ page }) => {
    await openFaceToFace(page);
    await page.getByRole('button', { name: 'Back to normal view', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Face to face', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: /tap, then talk/ })).toHaveCount(0);
  });

  test('the student room picks the phone’s own language the first time', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      locale: 'fr-FR',
    });
    const page = await context.newPage();
    await openStudentRoom(page);
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await expect(page.getByRole('button', { name: /My language\s*Français/ })).toBeVisible();
    await context.close();
  });

  test('the student page switches to Spanish from the gear menu and stays that way', async ({ page }) => {
    await openStudentRoom(page);
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await page.getByRole('button', { name: 'Página en español' }).click();
    await expect(page.getByRole('dialog', { name: 'Ajustes' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Page in English' })).toBeVisible();
    const report = await check(page, 'phone-390', 'student-settings-es');
    expect(report.overflow).toBe(0);
    expect(report.offscreen).toEqual([]);
    await page.reload();
    await expect(page.getByText('Conectado · Clase en vivo')).toBeVisible();
  });

  test('“Use the full layout” is remembered, and the header offers the phone layout back', async ({ page }) => {
    await openApp(page);
    await inSheet(
      page,
      'Settings and more',
      () => page.getByRole('button', { name: 'Use the full layout on this phone' }).click(),
      false
    );
    await page.reload();
    await page.getByRole('button', { name: 'Phone layout' }).click();
    await expect(page.getByRole('button', { name: 'Settings and more', exact: true })).toBeVisible();
  });
});
