// Ways to open each view of OverHeard in a test, shared by phone.spec.ts and i18nLayout.spec.ts.
import { expect, type Page } from '@playwright/test';

export async function mockTranslation(page: Page) {
  await page.route('**/api/mt', async (route) => {
    const { text, lang } = route.request().postDataJSON();
    await route.fulfill({ json: { translation: `[${lang}] ${text}`, provider: 'gtx', ms: 1 } });
  });
}

/** Opens the teacher's gear sheet, uses it, and closes it again. */
export async function inSheet(page: Page, name: string, use: () => Promise<unknown>, close = true) {
  await page.getByRole('button', { name, exact: true }).click();
  const sheet = page.getByRole('dialog', { name });
  await expect(sheet).toBeVisible();
  await use();
  if (close) await page.getByRole('button', { name: `Close ${name.toLowerCase()}` }).click();
}

// ---- Phone (teacher) ----

export async function openApp(page: Page, query = '') {
  await mockTranslation(page);
  await page.goto(`/?langs=es,pt${query}`);
  await inSheet(page, 'Settings and more', () =>
    page.getByRole('dialog', { name: 'Settings and more' }).getByRole('combobox').first().selectOption('gtx')
  );
}

export async function addCaption(page: Page) {
  await inSheet(page, 'Settings and more', async () => {
    await page
      .getByPlaceholder('Type an English classroom sentence to test translation silently…')
      .fill('Today we will learn about photosynthesis.');
    await page.getByRole('button', { name: 'Translate', exact: true }).click();
  });
  await expect(page.getByText('[es] Today we will learn about photosynthesis.').first()).toBeVisible();
}

/** Presses and holds the big button until its mode wheel opens (the pointer stays down). */
export async function holdMic(page: Page) {
  const mic = page.getByRole('button', { name: /Press and hold for modes/ });
  const box = (await mic.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(page.getByRole('menuitemradio', { name: 'Convo' })).toBeVisible();
}

export async function chooseMode(page: Page, mode: 'Lecture' | 'Convo') {
  await inSheet(
    page,
    'Settings and more',
    () =>
      page.getByRole('dialog', { name: 'Settings and more' }).getByRole('button', { name: mode, exact: true }).click(),
    false
  );
}

export async function openTwoWay(page: Page) {
  await openApp(page);
  await chooseMode(page, 'Convo');
  await expect(page.getByRole('button', { name: 'Face to face', exact: true })).toBeVisible();
}

export async function openFaceToFace(page: Page) {
  await openTwoWay(page);
  await page.getByRole('button', { name: 'Face to face', exact: true }).click();
  await expect(page.getByRole('button', { name: /tap, then talk/ }).first()).toBeVisible();
}

export async function openLecture(page: Page) {
  await openApp(page);
  await chooseMode(page, 'Lecture');
  await expect(page.getByRole('button', { name: 'Lecture settings and room', exact: true })).toBeVisible();
}

// ---- Student room (any width) ----

/** Starts a room with one translated line and opens it as a student. */
export async function openStudentRoom(page: Page, query = '') {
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

/** Every phone view, each opened from a fresh page. */
export const phoneViews: Record<string, (page: Page) => Promise<void>> = {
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

// ---- Desktop and tablet (teacher) ----

async function openDesktop(page: Page) {
  await mockTranslation(page);
  await page.goto('/?langs=es,pt');
  await page.getByRole('combobox').first().selectOption('gtx');
}

/** Columns view with one translated line and the Test Input bar open */
async function openDesktopCaptions(page: Page) {
  await openDesktop(page);
  await page.getByRole('button', { name: 'Test Input' }).click();
  await page
    .getByPlaceholder('Type an English classroom sentence to test translation silently…')
    .fill('Today we will learn about photosynthesis.');
  await page.getByRole('button', { name: 'Translate', exact: true }).click();
  await expect(page.getByText('[es] Today we will learn about photosynthesis.').first()).toBeVisible();
}

async function openDesktopWorkspace(page: Page, mode: 'Lecture' | 'Conversation') {
  await openDesktop(page);
  await page.getByRole('button', { name: 'Lecture/Conversation' }).click();
  await page.getByRole('button', { name: mode, exact: true }).click();
}

async function openDesktopRoom(page: Page) {
  await openDesktopWorkspace(page, 'Lecture');
  await page.getByRole('button', { name: 'Create student room' }).click();
  await page.getByRole('textbox', { name: 'Room PIN', exact: true }).fill('1234');
  await page.getByRole('button', { name: 'Create', exact: true }).click();
  await expect(page.getByLabel('Student room link')).toHaveValue(/\/[^/]+$/);
}

async function openDialog(page: Page, button: string | RegExp, dialog: string | RegExp) {
  await openDesktop(page);
  await page.getByRole('button', { name: button, exact: typeof button === 'string' }).click();
  await expect(page.getByRole('dialog', { name: dialog }).first()).toBeVisible();
}

export const desktopViews: Record<string, (page: Page) => Promise<void>> = {
  columns: openDesktopCaptions,
  subtitle: async (page) => {
    await openDesktopCaptions(page);
    await page.getByRole('button', { name: 'Subtitle', exact: true }).click();
    await expect(page.getByLabel('Bottom Subtitle Bar')).toBeVisible();
  },
  'file-menu': async (page) => {
    await openDesktop(page);
    await page.getByRole('button', { name: 'File', exact: true }).click();
    await expect(page.getByText('Export JSON').first()).toBeVisible();
  },
  languages: (page) => openDialog(page, /^Languages \(/, 'Target Classroom Languages'),
  settings: (page) => openDialog(page, 'Settings', 'Settings'),
  guide: (page) => openDialog(page, 'How to use OverHeard: Guide, FAQ, and Privacy', /guide|OverHeard/i),
  'report-problem': async (page) => {
    await openDesktop(page);
    await page.getByRole('button', { name: 'Something not working? Report a problem', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Close problem report' })).toBeVisible();
  },
  'paste-text': async (page) => {
    await openDesktop(page);
    await page.getByRole('button', { name: 'Paste text', exact: true }).first().click();
    await expect(page.getByText('Paste text to translate').first()).toBeVisible();
  },
  lecture: (page) => openDesktopWorkspace(page, 'Lecture'),
  'lecture-room-form': async (page) => {
    await openDesktopWorkspace(page, 'Lecture');
    await page.getByRole('button', { name: 'Create student room' }).click();
    await expect(page.getByRole('textbox', { name: 'Room PIN', exact: true })).toBeVisible();
  },
  'lecture-room-live': openDesktopRoom,
  'student-links': async (page) => {
    await openDesktopRoom(page);
    await page.getByRole('button', { name: /^Student links/ }).click();
    await expect(page.getByRole('dialog', { name: 'Student links' })).toBeVisible();
  },
  conversation: async (page) => {
    await openDesktopWorkspace(page, 'Conversation');
    await expect(page.getByRole('button', { name: 'Face to face', exact: true })).toBeVisible();
  },
  'face-to-face': async (page) => {
    await openDesktopWorkspace(page, 'Conversation');
    await page.getByRole('button', { name: 'Face to face', exact: true }).click();
    await expect(page.getByRole('button', { name: /tap, then talk/ }).first()).toBeVisible();
  },
  student: (page) => openStudentRoom(page),
};
