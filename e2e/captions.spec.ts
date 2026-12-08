import { expect, test } from '@playwright/test';

test('typed captions survive the switch from columns to subtitles', async ({ page }) => {
  await page.route('**/api/mt', async (route) => {
    const { text, lang } = route.request().postDataJSON();
    await route.fulfill({ json: { translation: `${lang}: ${text}`, provider: 'gtx', ms: 1 } });
  });
  await page.goto('/?langs=es,pt');
  await page.getByRole('combobox').selectOption('gtx');
  await page.getByRole('button', { name: 'Test Input' }).click();
  await page
    .getByPlaceholder('Type an English classroom sentence to test translation silently…')
    .fill('A classroom example');
  await page.getByRole('button', { name: 'Translate', exact: true }).click();
  await expect(page.getByText('es: A classroom example')).toBeVisible();
  await expect(page.getByText('pt: A classroom example')).toBeVisible();
  await page.getByRole('button', { name: 'Subtitle', exact: true }).click();
  await expect(page.getByLabel('Bottom Subtitle Bar')).toContainText('es: A classroom example');
});

test('Space activates a focused Settings button without requesting the microphone', async ({ page }) => {
  await page.goto('/');
  const microphoneRequests = await page.evaluateHandle(() => {
    const requests: MediaStreamConstraints[] = [];
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      if (constraints) requests.push(constraints);
      throw new DOMException('Microphone denied in test', 'NotAllowedError');
    };
    return requests;
  });

  await page.getByRole('button', { name: 'Settings', exact: true }).press('Space');

  await expect(page.getByRole('dialog', { name: 'Settings', exact: true })).toBeVisible();
  expect(await microphoneRequests.jsonValue()).toEqual([]);
});

test('Space starts the mic after a mouse click on a button, but a tabbed-to button keeps Space', async ({ page }) => {
  await page.goto('/');
  const microphoneRequests = await page.evaluateHandle(() => {
    const requests: MediaStreamConstraints[] = [];
    navigator.mediaDevices.getUserMedia = async (constraints) => {
      if (constraints) requests.push(constraints);
      throw new DOMException('Microphone denied in test', 'NotAllowedError');
    };
    return requests;
  });
  const testInput = page.getByRole('button', { name: 'Test Input' });
  const testBar = page.getByPlaceholder(/Type an English classroom sentence/);

  await testInput.click();
  await expect(testBar).toBeVisible();
  await expect(testInput).toBeFocused();
  await page.keyboard.press('Space');
  await expect.poll(async () => (await microphoneRequests.jsonValue()).length).toBe(1);
  await expect(testBar).toBeVisible();

  await page.keyboard.press('Tab');
  await page.keyboard.press('Shift+Tab');
  await expect(testInput).toBeFocused();
  await page.keyboard.press('Space');
  await expect(testBar).toBeHidden();
  expect(await microphoneRequests.jsonValue()).toHaveLength(1);
});

test('long caption tokens wrap inside their columns', async ({ page }) => {
  const url = 'https://school.example/' + 'classterm'.repeat(14);
  await page.route('**/api/mt', (route) => route.fulfill({ json: { translation: url, provider: 'gtx', ms: 1 } }));
  await page.goto('/?langs=es,pt');
  await page.getByRole('combobox').selectOption('gtx');
  await page.getByRole('button', { name: 'Test Input' }).click();
  await page.getByPlaceholder(/Type an English classroom sentence/).fill(url);
  await page.getByRole('button', { name: 'Translate', exact: true }).click();

  for (const name of ['English Captions', 'Spanish Translation']) {
    const column = page.getByRole('region', { name });
    const caption = column.getByText(url, { exact: true });
    await expect(caption).toBeVisible();
    const bounds = (await column.boundingBox())!;
    const lines = await caption.evaluate((element) => {
      const range = document.createRange();
      range.selectNodeContents(element);
      return Array.from(range.getClientRects(), ({ left, right }) => ({ left, right }));
    });
    expect(lines.length).toBeGreaterThan(1);
    expect(lines.every(({ left, right }) => left >= bounds.x && right <= bounds.x + bounds.width)).toBe(true);
  }
});

test('a long line in the Subtitle view transcript keeps English and its translation side by side', async ({ page }) => {
  // A long run-on line, the kind the mic hears at the end of class. With a long translation, the
  // English side used to shrink to one word per line (Bryan's screenshot of Dec 8).
  const english =
    'Okay everybody please remember to bring your laptops charged tomorrow because we are going to keep working when I am talking sorry thank you thank you have a great day';
  await page.route('**/api/mt', async (route) => {
    const { text, lang } = route.request().postDataJSON();
    await route.fulfill({ json: { translation: `${lang}: ${text} ${text}`, provider: 'gtx', ms: 1 } });
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('/?langs=es,pt');
  await page.getByRole('combobox').selectOption('gtx');
  await page.getByRole('button', { name: 'Test Input' }).click();
  await page.getByPlaceholder(/Type an English classroom sentence/).fill(english);
  await page.getByRole('button', { name: 'Translate', exact: true }).click();
  await page.getByRole('button', { name: 'Subtitle', exact: true }).click();

  const transcript = page.getByRole('region', { name: /^Recent Transcript/ });
  const line = transcript.getByText(english, { exact: true });
  await expect(line).toBeVisible();
  const translation = transcript.getByText(`es: ${english} ${english}`, { exact: true });
  await expect(translation).toBeVisible();
  const box = (await transcript.boundingBox())!;
  for (const side of [line, translation]) {
    const width = (await side.boundingBox())!.width;
    // Each side gets a real share of the row, never a sliver one word wide
    expect(width).toBeGreaterThan(box.width / 3);
  }
});
