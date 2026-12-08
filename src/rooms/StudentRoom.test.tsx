// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getChromeAvailability, getOnDeviceAvailability, startWaitingPack } from '../onDevice';
import { StudentRoom } from './StudentRoom';
import { emptyLecture } from './protocol';
import type { RoomSnapshot } from './protocol';
import type { LectureEntry } from '../conversation/lectureState';

const { translate, prepare } = vi.hoisted(() => ({ translate: vi.fn(), prepare: vi.fn() }));
vi.mock('./translateStudent', () => ({ createStudentTranslator: () => translate }));
vi.mock('../onDevice', () => ({
  PACK_NEEDS_CLICK: -2,
  prepareOnDeviceTranslators: prepare,
  getOnDeviceAvailability: vi.fn(async () => 'unavailable'),
  // 'downloadable' means Chrome's own pack; 'unavailable' means a Bergamot model would be used
  getChromeAvailability: vi.fn(async () => 'downloadable'),
  startWaitingPack: vi.fn(),
  waitingPackSize: vi.fn(() => ({ size: '34 MB' })),
  isOnDeviceTranslationSupported: vi.fn(() => true),
  hasChromeTranslator: vi.fn(() => true),
  hasOnDeviceWorked: vi.fn(() => false),
  onOnDeviceWorkedChange: vi.fn(() => () => {}),
}));
vi.mock('../translation/bergamot/engine', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../translation/bergamot/engine')>()),
  hasBergamotModel: (lang: string) => ['ur', 'es', 'prs'].includes(lang),
}));
class FakeEvents extends EventTarget {
  static instances: FakeEvents[] = [];
  url: string;
  onerror: (() => void) | null = null;
  close = vi.fn();
  constructor(url: string) {
    super();
    this.url = url;
    FakeEvents.instances.push(this);
  }
  emit(name: string, data: unknown) {
    this.dispatchEvent(new MessageEvent(name, { data: JSON.stringify(data) }));
  }
}
const entry: LectureEntry = {
  id: 'one',
  timestamp: 100,
  english: 'Welcome to science',
  translations: { es: 'Bienvenidos a ciencias' },
  failedLangs: {},
};
const snapshot = (): RoomSnapshot => ({
  ...emptyLecture(),
  entries: [entry],
  selectedLangs: ['es'],
  revision: 1,
  teacherOnline: true,
  ended: false,
  isListening: true,
});
beforeEach(() => {
  localStorage.clear();
  FakeEvents.instances = [];
  translate.mockReset();
  prepare.mockReset();
  translate.mockImplementation(async (text: string, language: string) => `${language}:${text}`);
  vi.stubGlobal('EventSource', FakeEvents);
  vi.stubGlobal('SpeechRecognition', vi.fn());
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
const emit = async (data = snapshot()) => {
  await act(async () => FakeEvents.instances[0].emit('snapshot', data));
};

describe('student lecture view', () => {
  it('defaults to Spanish with the Claude voice when no preferences are saved', async () => {
    render(<StudentRoom code="macbookairtest" />);
    await emit();
    expect((screen.getByLabelText('My language') as HTMLSelectElement).value).toBe('es');
    expect((screen.getByLabelText('Voice') as HTMLSelectElement).value).toBe('es_MX-claude-high');
    expect(screen.getByText('Bienvenidos a ciencias')).toBeTruthy();
  });

  it('offers a download gesture for the default language on a direct room link', async () => {
    vi.mocked(getOnDeviceAvailability).mockResolvedValueOnce('downloadable');
    render(<StudentRoom code="science-101" />);
    await emit({ ...snapshot(), selectedLangs: [], entries: [] });
    fireEvent.click(await screen.findByRole('button', { name: 'Download language for this device' }));
    expect(prepare).toHaveBeenCalledWith(['es'], expect.any(Function));
  });

  it('shows the size of an on-device model before downloading it, and starts it on that click', async () => {
    localStorage.setItem('overheard.studentPrefs', JSON.stringify({ language: 'ur' }));
    vi.mocked(getOnDeviceAvailability).mockResolvedValueOnce('downloadable');
    vi.mocked(getChromeAvailability).mockResolvedValueOnce('unavailable');
    render(<StudentRoom code="science-101" />);
    await emit({ ...snapshot(), selectedLangs: [], entries: [] });
    fireEvent.click(await screen.findByRole('button', { name: 'Download Urdu for this device (34 MB)' }));
    expect(prepare).toHaveBeenCalledWith(['ur'], expect.any(Function));
    const report = prepare.mock.calls[0][1] as (code: string, progress: number | null) => void;
    act(() => report('ur', -2));
    expect(startWaitingPack).toHaveBeenCalledWith('ur');
    act(() => report('ur', 0.5));
    expect(screen.getByText('Downloading Urdu… 50%')).toBeTruthy();
  });

  it('switches the whole page theme, not only the caption area', async () => {
    document.documentElement.classList.add('dark'); // as index.html does
    render(<StudentRoom code="science-101" />);
    await emit();
    fireEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Switch to dark mode' }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it.each([
    ['phone', true],
    ['wide screen', false],
  ])('puts each line in the right reading order on a %s', async (_name, matches) => {
    vi.stubGlobal('matchMedia', () => ({ matches, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    localStorage.setItem('overheard.phoneLayout', 'full'); // the phone layout has its own caption list
    render(<StudentRoom code="science-101" />);
    await emit({ ...snapshot(), interim: 'Today', liveTranslations: { es: 'Hoy' } });
    const isBefore = (first: string, second: string) =>
      Boolean(
        screen.getByText(first).compareDocumentPosition(screen.getByText(second)) & Node.DOCUMENT_POSITION_FOLLOWING
      );
    expect(isBefore('Bienvenidos a ciencias', 'Welcome to science')).toBe(matches);
    expect(isBefore('Hoy', 'Today')).toBe(matches);
    // Either way, the label starts the line instead of splitting it
    expect(isBefore('Speaking live…', 'Hoy')).toBe(true);
    expect(isBefore('Speaking live…', 'Today')).toBe(true);
  });

  it('switches the page language apart from the caption language, and remembers it', async () => {
    const { unmount } = render(<StudentRoom code="science-101" />);
    await emit();
    const toSpanish = screen.getByRole('button', { name: 'Página en español' });
    expect(toSpanish.getAttribute('lang')).toBe('es');
    fireEvent.click(toSpanish);

    // The page is in Spanish and the captions are untouched
    expect(screen.getByRole('main').getAttribute('lang')).toBe('es');
    expect(screen.getByText('Salir de la sala')).toBeTruthy();
    expect((screen.getByLabelText('Mi idioma') as HTMLSelectElement).value).toBe('es');
    expect(screen.getByText('Welcome to science').closest('[lang]')?.getAttribute('lang')).toBe('en');
    expect(screen.getByRole('button', { name: 'Leer desde el n.º 1 en Español' })).toBeTruthy();

    // Any caption language: the page stays in Spanish, with a way back to English
    for (const captions of ['pt', 'ar', 'en']) {
      fireEvent.change(screen.getByLabelText('Mi idioma'), { target: { value: captions } });
      expect(screen.getByText('Salir de la sala')).toBeTruthy();
      expect(screen.getByRole('button', { name: 'Page in English' }).getAttribute('lang')).toBe('en');
    }
    unmount();

    FakeEvents.instances = [];
    render(<StudentRoom code="another-room" />);
    await emit();
    expect((screen.getByLabelText('Mi idioma') as HTMLSelectElement).value).toBe('en');
    fireEvent.click(screen.getByRole('button', { name: 'Page in English' }));
    expect(screen.getByText('Leave room')).toBeTruthy();

    // English captions on the English page need no button; nor does a language without page text
    expect(screen.queryByRole('button', { name: /^(Página|Page) (en|em|in) / })).toBeNull();
    fireEvent.change(screen.getByLabelText('My language'), { target: { value: 'ar' } });
    expect(screen.queryByRole('button', { name: /^(Página|Page) (en|em|in) / })).toBeNull();
    fireEvent.change(screen.getByLabelText('My language'), { target: { value: 'pt' } });
    fireEvent.click(screen.getByRole('button', { name: 'Página em português' }));
    expect(screen.getByText('Sair da sala')).toBeTruthy();
  });

  it('offers the page language in the phone layout, and remembers it from the first visit', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    const { unmount } = render(<StudentRoom code="science-101" />);
    // Chosen before the room connects, while the caption language is still a guess
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Página en español' }));
    expect(screen.getByRole('main').getAttribute('lang')).toBe('es');
    expect(screen.getByRole('dialog', { name: 'Ajustes' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cerrar los ajustes' })).toBeTruthy();
    expect(screen.getByRole('button', { name: /^Mi idioma\s*Español$/ })).toBeTruthy();
    await emit({ ...snapshot(), selectedLangs: ['pt'] });
    // The teacher's first language no longer replaces what the student was shown
    expect(screen.getByRole('button', { name: /^Mi idioma\s*Español$/ })).toBeTruthy();
    unmount();

    FakeEvents.instances = [];
    render(<StudentRoom code="science-101" />);
    expect(screen.getByRole('main').getAttribute('lang')).toBe('es');
    expect(screen.getByText('Conectando con tu docente…')).toBeTruthy();
  });

  it('changes the status message already on screen when the page language changes', async () => {
    render(<StudentRoom code="science-101" />);
    expect(screen.getByText('Connecting to your teacher…')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Página en español' }));
    expect(screen.getByText('Conectando con tu docente…')).toBeTruthy();
    await emit({ ...snapshot(), ended: true });
    expect(screen.getByText('Esta clase ha terminado.')).toBeTruthy();
  });

  it('is read-only and reuses teacher translations without starting a microphone', async () => {
    render(<StudentRoom code="science-101" />);
    await emit();
    fireEvent.change(screen.getByLabelText('My language'), { target: { value: 'es' } });
    expect(screen.getByText('Bienvenidos a ciencias')).toBeTruthy();
    expect(translate).not.toHaveBeenCalled();
    expect(window.SpeechRecognition).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /start|pause|clear|import|create room/i })).toBeNull();
    expect(screen.queryByLabelText('Lecture line text')).toBeNull();
    expect(prepare).not.toHaveBeenCalled();
  });
  it('waits for pending teacher translations, then translates only an additional language', async () => {
    render(<StudentRoom code="science-101" />);
    await emit({ ...snapshot(), entries: [{ ...entry, translations: {} }] });
    fireEvent.change(screen.getByLabelText('My language'), { target: { value: 'es' } });
    expect(translate).not.toHaveBeenCalled();
    await act(async () => FakeEvents.instances[0].emit('patch', { ...snapshot(), removedIds: [], revision: 2 }));
    expect(screen.getByText('Bienvenidos a ciencias')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('My language'), { target: { value: 'fr' } });
    await waitFor(() => expect(screen.getByText('fr:Welcome to science')).toBeTruthy());
    expect(translate).toHaveBeenCalledTimes(1);
    expect(prepare).toHaveBeenCalledWith(['fr']);
    // A later teacher-provided result takes precedence over the student's cached one.
    await emit({
      ...snapshot(),
      entries: [{ ...entry, translations: { ...entry.translations, fr: 'Bienvenue en sciences' } } as typeof entry],
    });
    expect(screen.getByText('Bienvenue en sciences')).toBeTruthy();
  });
  it('does not resurrect removed rows when a local translation finishes after a clear', async () => {
    let finish!: (value: string) => void;
    translate.mockImplementation(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        })
    );
    render(<StudentRoom code="science-101" />);
    await emit();
    fireEvent.change(screen.getByLabelText('My language'), { target: { value: 'fr' } });
    await emit({ ...snapshot(), entries: [], revision: 2 });
    await act(async () => finish('Old translation'));
    expect(screen.queryByText('Old translation')).toBeNull();
    expect(screen.queryByText('Welcome to science')).toBeNull();
  });
  it('shows a browser fallback and renders shared captions in a read-only pop-out', async () => {
    render(<StudentRoom code="science-101" />);
    await emit();
    fireEvent.click(screen.getByRole('button', { name: 'Pop out lecture' }));
    expect(screen.getByRole('alert').textContent).toContain('unavailable in this browser');
    const pipDocument = document.implementation.createHTMLDocument('PiP');
    const win = { document: pipDocument, addEventListener: vi.fn(), close: vi.fn(), closed: false };
    vi.stubGlobal('documentPictureInPicture', { requestWindow: vi.fn(async () => win) });
    fireEvent.change(screen.getByLabelText('My language'), { target: { value: 'es' } });
    fireEvent.click(screen.getByRole('button', { name: 'Pop out lecture' }));
    await waitFor(() => expect(within(pipDocument.body).getByText('Bienvenidos a ciencias')).toBeTruthy());
    expect(
      [...pipDocument.querySelectorAll('button')].some((button) => /mic|listening/i.test(button.textContent || ''))
    ).toBe(false);
    await emit({ ...snapshot(), interim: 'A new sentence', liveTranslations: { es: 'Una nueva frase' } });
    expect(within(pipDocument.body).getByText('Una nueva frase')).toBeTruthy();
    cleanup();
    expect(win.close).toHaveBeenCalled();
  });

  it('defaults to dark mode, toggles with Sun/Moon button, and restores saved student + pop-out preferences across rooms', async () => {
    const pipDocument = document.implementation.createHTMLDocument('PiP');
    Object.defineProperty(pipDocument, 'defaultView', { value: window, configurable: true });
    const win = { document: pipDocument, addEventListener: vi.fn(), close: vi.fn(), closed: false };
    vi.stubGlobal('documentPictureInPicture', { requestWindow: vi.fn(async () => win) });

    render(<StudentRoom code="room-one" />);
    await emit();
    const main = screen.getByRole('main');
    expect(main.className).toContain('conversation-dark');

    fireEvent.click(screen.getByRole('button', { name: 'Switch to light mode' }));
    expect(main.className).not.toContain('conversation-dark');
    expect(screen.getByRole('button', { name: 'Switch to dark mode' })).toBeTruthy();

    fireEvent.change(screen.getByLabelText('My language'), { target: { value: 'es' } });
    fireEvent.click(screen.getByRole('button', { name: 'Larger text' }));
    fireEvent.click(screen.getByRole('button', { name: 'Pop out lecture' }));
    await waitFor(() =>
      expect(within(pipDocument.body).getByRole('button', { name: /Side by side columns/i })).toBeTruthy()
    );
    fireEvent.click(within(pipDocument.body).getByRole('button', { name: /Side by side columns/i }));
    expect(pipDocument.body.querySelector('[data-layout="columns"]')).toBeTruthy();

    // Opening another room on the same device restores light mode, Spanish, font size, and side-by-side pop-out
    cleanup();
    const pipDoc2 = document.implementation.createHTMLDocument('PiP2');
    Object.defineProperty(pipDoc2, 'defaultView', { value: window, configurable: true });
    const win2 = { document: pipDoc2, addEventListener: vi.fn(), close: vi.fn(), closed: false };
    vi.stubGlobal('documentPictureInPicture', { requestWindow: vi.fn(async () => win2) });

    render(<StudentRoom code="room-two" />);
    await emit();
    expect(screen.getByRole('main').className).not.toContain('conversation-dark');
    expect((screen.getByLabelText('My language') as HTMLSelectElement).value).toBe('es');
    fireEvent.click(screen.getByRole('button', { name: 'Pop out lecture' }));
    await waitFor(() => expect(pipDoc2.body.querySelector('[data-layout="columns"]')).toBeTruthy());
  });

  it('reads sequentially from a clicked cell, stops at backlog end, supports pause/resume/stop, and handles live Read aloud', async () => {
    class FakeUtterance {
      text: string;
      lang = '';
      voice: { lang: string } | null = null;
      onend: (() => void) | null = null;
      onerror: (() => void) | null = null;
      constructor(text: string) {
        this.text = text;
      }
    }
    const spokenQueue: FakeUtterance[] = [];
    const speak = vi.fn((u: FakeUtterance) => spokenQueue.push(u));
    const pause = vi.fn();
    const resume = vi.fn();
    const cancel = vi.fn(() => {
      spokenQueue.length = 0;
    });
    vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
    vi.stubGlobal('speechSynthesis', {
      speak,
      pause,
      resume,
      cancel,
      getVoices: () => [{ lang: 'es-MX' }, { lang: 'pt-BR' }],
      get speaking() {
        return spokenQueue.length > 0;
      },
      get pending() {
        return spokenQueue.length > 1;
      },
    });

    const entries: LectureEntry[] = [
      { id: 'e1', timestamp: 1, english: 'First line', translations: { es: 'Primera línea' }, failedLangs: {} },
      { id: 'e2', timestamp: 2, english: 'Second line', translations: { es: 'Segunda línea' }, failedLangs: {} },
      { id: 'e3', timestamp: 3, english: 'Third line', translations: { es: 'Tercera línea' }, failedLangs: {} },
    ];
    render(<StudentRoom code="science-101" />);
    await emit({ ...snapshot(), entries, selectedLangs: ['es'] });

    fireEvent.change(screen.getByLabelText('My language'), { target: { value: 'es' } });
    fireEvent.change(screen.getByLabelText('Voice'), { target: { value: 'es_MX-ald-medium' } });
    expect(JSON.parse(localStorage.getItem('overheard.voices')!).es).toBe('es_MX-ald-medium');

    // Click play on row #2 in Spanish: reads #2 then #3 and stops at end of backlog
    fireEvent.click(screen.getByRole('button', { name: 'Read from #2 in Spanish' }));
    expect(speak).toHaveBeenCalledTimes(1);
    expect(spokenQueue[0].text).toBe('Segunda línea');

    // Pause and Resume
    fireEvent.click(screen.getByRole('button', { name: 'Pause' }));
    expect(pause).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Resume' }));
    expect(resume).toHaveBeenCalledTimes(1);

    // Finish #2 -> advances to #3
    await act(async () => {
      spokenQueue.shift()?.onend?.();
    });
    expect(speak).toHaveBeenCalledTimes(2);
    expect(spokenQueue[0].text).toBe('Tercera línea');

    // Finish #3 -> stops cleanly because Read aloud is off
    await act(async () => {
      spokenQueue.shift()?.onend?.();
    });
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull();

    // New entry arrives while Read aloud is off: does not auto-speak
    const entry4: LectureEntry = {
      id: 'e4',
      timestamp: 4,
      english: 'Fourth line',
      translations: { es: 'Cuarta línea' },
      failedLangs: {},
    };
    await emit({ ...snapshot(), entries: [...entries, entry4], selectedLangs: ['es'], revision: 2 });
    expect(speak).toHaveBeenCalledTimes(2);

    // Enable live Read aloud: does not replay #1-#4, only speaks newly arriving #5
    fireEvent.click(screen.getByRole('checkbox', { name: 'Read aloud' }));
    expect(speak).toHaveBeenCalledTimes(2);

    const entry5: LectureEntry = {
      id: 'e5',
      timestamp: 5,
      english: 'Fifth line',
      translations: { es: 'Quinta línea' },
      failedLangs: {},
    };
    await emit({ ...snapshot(), entries: [...entries, entry4, entry5], selectedLangs: ['es'], revision: 3 });
    expect(speak).toHaveBeenCalledTimes(3);
    expect(spokenQueue[0].text).toBe('Quinta línea');

    fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    expect(cancel).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Stop' })).toBeNull();
  });

  it('replays the student tour from Settings, in the page language', async () => {
    render(<StudentRoom code="tour-room" />);
    await emit();

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Replay tour' }));
    expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull();
    const tour = await screen.findByRole('dialog', { name: 'Page tour' });
    expect(within(tour).getByText('Welcome!')).toBeTruthy();
    // jsdom lays nothing out, so the steps that point at a control are skipped and Welcome is the last
    fireEvent.click(within(tour).getByRole('button', { name: 'Done' }));
    expect(screen.queryByRole('dialog', { name: 'Page tour' })).toBeNull();
  });

  it('lets students configure voices via the Voice settings modal and export lecture JSON with a legible room filename', async () => {
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    URL.createObjectURL = vi.fn(() => 'blob:student-export');
    URL.revokeObjectURL = vi.fn();

    render(<StudentRoom code="piper-test-001" />);
    await emit();

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reader Voices' }));
    fireEvent.change(screen.getByLabelText('Default Spanish voice'), {
      target: { value: 'es_MX-ald-medium' },
    });
    expect(JSON.parse(localStorage.getItem('overheard.voices')!).es).toBe('es_MX-ald-medium');
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));

    // Selecting Spanish in My language reflects the saved default voice from Voice settings
    fireEvent.change(screen.getByLabelText('My language'), { target: { value: 'es' } });
    expect((screen.getByLabelText('Voice') as HTMLSelectElement).value).toBe('es_MX-ald-medium');

    // Exporting JSON sets a legible filename containing the room name
    fireEvent.click(screen.getByRole('button', { name: 'Export JSON' }));
    expect(clickSpy).toHaveBeenCalledTimes(1);
    const anchor = clickSpy.mock.instances[0] as HTMLAnchorElement;
    expect(anchor.download).toMatch(/^overheard_lecture_piper-test-001_\d{4}-\d{2}-\d{2}\.json$/);
    // Students can save the same file to their own Google Drive
    expect(screen.getByRole('button', { name: 'Save to Drive' })).toBeTruthy();

    const homeLink = screen.getByRole('link', { name: /OverHeard/i }) as HTMLAnchorElement;
    expect(homeLink.getAttribute('href')).toBe('/');

    URL.createObjectURL = originalCreateObjectURL;
    URL.revokeObjectURL = originalRevokeObjectURL;
  });
});

describe('student translator choice', () => {
  it('lets a student keep translation on their device, saves it, and names a language that needs online', async () => {
    render(<StudentRoom code="science-101" />);
    await emit({ ...snapshot(), selectedLangs: ['ps'], entries: [] });
    fireEvent.change(screen.getByLabelText('My language'), { target: { value: 'ps' } });
    expect(screen.queryByRole('alert')).toBeNull();
    fireEvent.change(screen.getByLabelText('Translate'), { target: { value: 'on-device' } });
    expect((await screen.findByRole('alert')).textContent).toContain(
      '⚠ Pashto: “Only on this device” can’t translate this language here'
    );
    expect(JSON.parse(localStorage.getItem('overheard.studentPrefs')!).onDeviceOnly).toBe(true);
    expect(prepare).toHaveBeenCalledWith(['ps']);
  });

  it('makes its own live captions when the teacher selected the language but could not translate it', async () => {
    render(<StudentRoom code="science-101" />);
    const failed = { ...entry, translations: {}, failedLangs: { ps: true } };
    await emit({ ...snapshot(), selectedLangs: ['ps'], entries: [failed], interim: 'The cell membrane' });
    fireEvent.change(screen.getByLabelText('My language'), { target: { value: 'ps' } });
    await waitFor(() => expect(translate).toHaveBeenCalledWith('The cell membrane', 'ps'));
    expect(translate).toHaveBeenCalledWith('Welcome to science', 'ps');
  });
});

describe('student waiting for the teacher', () => {
  it('waits on a link opened before class and connects once the teacher starts', async () => {
    vi.useFakeTimers();
    try {
      let open = false;
      const fetchMock = vi.fn(async () => ({ ok: open, status: open ? 200 : 404, json: async () => ({}) }));
      vi.stubGlobal('fetch', fetchMock);
      render(<StudentRoom code="murphy-p3" />);
      await act(async () => {
        FakeEvents.instances[0].onerror?.();
      });
      expect(screen.getByText(/Waiting for your teacher to start room murphy-p3/)).toBeTruthy();
      expect(FakeEvents.instances[0].close).toHaveBeenCalled();

      // Still closed on the next check: keeps waiting without opening another stream
      await act(async () => {
        await vi.advanceTimersByTimeAsync(4000);
      });
      expect(FakeEvents.instances).toHaveLength(1);

      open = true;
      await act(async () => {
        await vi.advanceTimersByTimeAsync(4000);
      });
      expect(FakeEvents.instances).toHaveLength(2);
      await act(async () => FakeEvents.instances[1].emit('snapshot', snapshot()));
      expect(screen.getByText('Bienvenidos a ciencias')).toBeTruthy();
      expect(screen.queryByText(/Waiting for your teacher/)).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('a student link whose room has ended', () => {
  const closedRoom = () => {
    let open = false;
    const fetchMock = vi.fn(async () => ({ ok: open, status: open ? 200 : 404, json: async () => ({}) }));
    vi.stubGlobal('fetch', fetchMock);
    return { fetchMock, setOpen: (value: boolean) => (open = value) };
  };
  const goDead = async () => {
    await act(async () => {
      FakeEvents.instances.at(-1)!.onerror?.();
    });
  };
  const savedFile = (studentLinks?: unknown) =>
    JSON.stringify({
      format: 'overheard-lecture',
      version: 1,
      selectedLangs: ['es'],
      ...(studentLinks ? { studentLinks } : {}),
      entries: [entry],
    });
  const openFile = async (text: string, name = 'overheard_lecture_murphy-p3_2026-12-07.json') => {
    fireEvent.change(screen.getByLabelText('Open lecture file'), {
      target: { files: [{ name, size: text.length, text: async () => text }] },
    });
    // Works with fake timers too: only the file's text() promise has to settle
    await act(async () => {
      for (let i = 0; i < 5; i++) await Promise.resolve();
    });
    expect(screen.getByText(`Saved lecture: ${name}. Not live.`)).toBeTruthy();
  };

  it('opens a saved lecture offline with only the options of an -esl3 link', async () => {
    closedRoom();
    render(<StudentRoom code="murphy-p3-esl3" />);
    await goDead();
    expect(screen.getByText(/Class over\? Open the lecture file/)).toBeTruthy();
    await openFile(savedFile());
    expect(screen.getByText('Welcome to science')).toBeTruthy();
    expect(screen.queryByText('Bienvenidos a ciencias')).toBeNull();
    expect((screen.getByLabelText('My language') as HTMLSelectElement).value).toBe('en');
    expect((screen.getByLabelText('My language') as HTMLSelectElement).disabled).toBe(true);
    expect(screen.queryByRole('button', { name: /Paste text/ })).toBeNull();
    expect(screen.getByText(/set this link to English only/)).toBeTruthy();
    expect(screen.queryByText(/Waiting for your teacher/)).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Close file' }));
    expect(screen.getByText(/Waiting for your teacher to start room murphy-p3-esl3/)).toBeTruthy();
    expect(screen.queryByText('Welcome to science')).toBeNull();
  });

  it('takes the level from the file list, and offers the live class without closing the file', async () => {
    vi.useFakeTimers();
    try {
      const room = closedRoom();
      render(<StudentRoom code="murphy-p3-beginners" />);
      await goDead();
      await openFile(savedFile([{ code: 'murphy-p3-beginners', limit: 'listen-english' }]));
      expect(screen.getByText(/set this link to English listening/)).toBeTruthy();
      expect(screen.getByText('Bienvenidos a ciencias')).toBeTruthy();

      // Same code, next class: the page is still checking and finds it live
      room.setOpen(true);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(4000);
      });
      await act(async () => FakeEvents.instances.at(-1)!.emit('snapshot', snapshot()));
      expect(screen.getByText('Your class is live now.')).toBeTruthy();
      expect(screen.getByText(/Saved lecture:/)).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Go to the live class' }));
      expect(screen.getByText('Connected · Lecture live')).toBeTruthy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('opens a past lecture during a live class, and goes back to the live class', async () => {
    render(<StudentRoom code="murphy-p3" />);
    await emit({ ...snapshot(), entries: [] });
    // While the room is open there is no banner, just the two buttons by Save
    expect(screen.queryByText(/Class over\? Open the lecture file/)).toBeNull();
    expect(screen.getByRole('button', { name: 'Open from Drive' })).toBeTruthy();
    await openFile(savedFile());
    expect(screen.getByText('Welcome to science')).toBeTruthy();
    expect(screen.getByText('Your class is live now.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Go to the live class' }));
    expect(screen.queryByText('Welcome to science')).toBeNull();
  });

  it('says so when a file is not a lecture file', async () => {
    closedRoom();
    render(<StudentRoom code="murphy-p3" />);
    await goDead();
    fireEvent.change(screen.getByLabelText('Open lecture file'), {
      target: { files: [{ name: 'notes.json', size: 2, text: async () => '{}' }] },
    });
    expect((await screen.findByRole('alert')).textContent).toMatch(/Could not open that file/);
  });

  it('checks less and less often, and stops for the night with a clear notice', async () => {
    vi.useFakeTimers();
    try {
      const { fetchMock } = closedRoom();
      render(<StudentRoom code="murphy-p3" />);
      await goDead();
      const checks = async (ms: number) => {
        const before = fetchMock.mock.calls.length;
        await act(async () => {
          await vi.advanceTimersByTimeAsync(ms);
        });
        return fetchMock.mock.calls.length - before;
      };
      // Every 4 seconds for the first 10 minutes
      expect(await checks(60_000)).toBe(15);
      await checks(9 * 60_000);
      // Then every 30 seconds until an hour, then every 2 minutes
      expect(await checks(5 * 60_000)).toBe(10);
      await checks(45 * 60_000);
      expect(await checks(20 * 60_000)).toBe(10);
      expect(screen.queryByText(/stopped checking/)).toBeNull();
      await checks(3 * 60 * 60_000);
      expect(screen.getByRole('alert').textContent).toMatch(/Room murphy-p3 isn’t open, so this page stopped checking/);
      expect(await checks(12 * 60 * 60_000)).toBe(0);

      // The student comes back to the tab: check now and start over
      const before = fetchMock.mock.calls.length;
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
      expect(fetchMock.mock.calls.length).toBe(before);
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
      await act(async () => {
        document.dispatchEvent(new Event('visibilitychange'));
      });
      expect(fetchMock.mock.calls.length).toBe(before + 1);
      expect(screen.queryByText(/stopped checking/)).toBeNull();
      expect(await checks(60_000)).toBe(15);

      // A hidden tab never checks
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
      await checks(4000);
      expect(await checks(60 * 60_000)).toBe(0);
    } finally {
      // @ts-expect-error back to jsdom's own getter
      delete document.visibilityState;
      vi.useRealTimers();
    }
  });
});

const stubSpeech = () => {
  class FakeUtterance {
    text: string;
    lang = '';
    voice: { lang: string } | null = null;
    onend: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor(text: string) {
      this.text = text;
    }
  }
  const spoken: FakeUtterance[] = [];
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance);
  vi.stubGlobal('speechSynthesis', {
    speak: vi.fn((u: FakeUtterance) => spoken.push(u)),
    pause: vi.fn(),
    resume: vi.fn(),
    cancel: vi.fn(() => {
      spoken.length = 0;
    }),
    getVoices: () => [{ lang: 'en-US' }, { lang: 'es-MX' }],
    get speaking() {
      return spoken.length > 0;
    },
    get pending() {
      return spoken.length > 1;
    },
  });
  return spoken;
};
const join = async (limit: string, data = snapshot()) => {
  await act(async () => FakeEvents.instances[0].emit('access', { limit }));
  await emit(data);
};

describe('teacher limits on a student link', () => {
  it('full support: no note, and translated lines can be read aloud', async () => {
    render(<StudentRoom code="murphy-p3" />);
    await join('full');
    expect(screen.queryByRole('note')).toBeNull();
    expect(screen.getByRole('button', { name: 'Read from #1 in Spanish' })).toBeTruthy();
  });

  it('English audio only: captions stay in my language, but only English is read aloud', async () => {
    const spoken = stubSpeech();
    localStorage.setItem('overheard.voices', JSON.stringify({ en: 'browser' }));
    render(<StudentRoom code="murphy-p3-esl3" />);
    await join('listen-english');
    expect(screen.getByRole('note').textContent).toMatch(/English listening/);
    expect(screen.getByText('Bienvenidos a ciencias')).toBeTruthy();
    expect((screen.getByLabelText('My language') as HTMLSelectElement).disabled).toBe(false);
    expect(screen.queryByRole('button', { name: 'Read from #1 in Spanish' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Read from #1 in English' }));
    await waitFor(() => expect(spoken[0]?.text).toBe('Welcome to science'));
    // The big toolbar Pause works as usual
    const toolbar = screen.getByRole('group', { name: 'Reading aloud' });
    fireEvent.click(within(toolbar).getByRole('button', { name: /Pause/ }));
    expect(within(toolbar).getByRole('button', { name: /Resume/ })).toBeTruthy();
    // Paste text still translates here; the panel limits what it reads aloud
    expect(screen.getByRole('button', { name: /Paste text/ })).toBeTruthy();
  });

  it('English only: no translation at all, and the saved language choice is kept', async () => {
    localStorage.setItem('overheard.studentPrefs', JSON.stringify({ language: 'es' }));
    render(<StudentRoom code="murphy-p3-eng" />);
    await join('english-only', { ...snapshot(), interim: 'Today', liveTranslations: { es: 'Hoy' } });
    expect(screen.getByRole('note').textContent).toMatch(/English only/);
    const select = screen.getByLabelText('My language') as HTMLSelectElement;
    expect(select.value).toBe('en');
    expect(select.disabled).toBe(true);
    expect(screen.queryByLabelText('Translate')).toBeNull();
    expect(screen.queryByText('Bienvenidos a ciencias')).toBeNull();
    expect(screen.queryByText('Hoy')).toBeNull();
    expect(screen.getByText('Welcome to science')).toBeTruthy();
    expect(translate).not.toHaveBeenCalled();
    expect(prepare).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem('overheard.studentPrefs')!).language).toBe('es');
    // Paste text would translate, so it isn't offered
    expect(screen.queryByRole('button', { name: /Paste text/ })).toBeNull();
  });
});

describe('student phone layout', () => {
  beforeEach(() => window.history.replaceState(null, '', '/?layout=phone'));
  afterEach(() => window.history.replaceState(null, '', '/'));

  it('shows only the captions, a status line and one gear, in the phone’s own language', async () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['pt-BR', 'en-US']);
    render(<StudentRoom code="phonetest" />);
    const translated = { ...entry, translations: { es: 'Bienvenidos a ciencias', pt: 'Bem-vindos à ciência' } };
    await emit({ ...snapshot(), selectedLangs: ['es', 'pt'], entries: [translated] });
    const log = screen.getByRole('log', { name: /captions/i });
    expect(within(log).getByText('Bem-vindos à ciência')).toBeTruthy();
    // The English that was said stays underneath, smaller
    expect(within(log).getByText('Welcome to science')).toBeTruthy();
    // Everything else sits behind the gear; the sheet stays closed until it is tapped
    const gear = screen.getByRole('button', { name: 'Settings' });
    expect(screen.queryByRole('dialog', { name: 'Settings' })).toBeNull();
    fireEvent.click(gear);
    expect(screen.getByRole('dialog', { name: 'Settings' })).toBeTruthy();
    expect(screen.getByText('Room phonetest')).toBeTruthy();
  });

  it('uses the teacher’s first language when the phone is in English, then remembers it', async () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-US']);
    render(<StudentRoom code="phonetest" />);
    await emit({ ...snapshot(), selectedLangs: ['ur'], entries: [{ ...entry, translations: { ur: 'سائنس' } }] });
    const log = screen.getByRole('log', { name: /captions/i });
    expect(within(log).getByText('سائنس')).toBeTruthy();
    await waitFor(() => expect(JSON.parse(localStorage.getItem('overheard.studentPrefs')!).language).toBe('ur'));
  });

  it('applies a teacher limit: English only locks the language, English audio reads English on tap', async () => {
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['es-MX']);
    const { unmount } = render(<StudentRoom code="murphy-p3-eng" />);
    await join('english-only');
    let log = screen.getByRole('log', { name: /captions/i });
    expect(within(log).queryByText('Bienvenidos a ciencias')).toBeNull();
    expect(within(log).getByText('Welcome to science')).toBeTruthy();
    expect(screen.getByRole('note')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect((screen.getByRole('button', { name: /My language/ }) as HTMLButtonElement).disabled).toBe(true);
    unmount();
    FakeEvents.instances = [];

    const spoken = stubSpeech();
    localStorage.setItem('overheard.voices', JSON.stringify({ en: 'browser' }));
    render(<StudentRoom code="murphy-p3-esl3" />);
    await join('listen-english');
    log = screen.getByRole('log', { name: /captions/i });
    fireEvent.click(within(log).getByText('Bienvenidos a ciencias'));
    await waitFor(() => expect(spoken[0]?.text).toBe('Welcome to science'));
  });
});

describe('Ask AI study buttons', () => {
  const opened = () => {
    const open = vi.fn(() => null);
    vi.stubGlobal('open', open);
    return open;
  };
  const query = (open: ReturnType<typeof opened>) =>
    new URL((open.mock.calls[0] as unknown as [string])[0]).searchParams.get('q') ?? '';

  it('opens Google AI Mode in a new tab, right in the click, with the line and the student’s language', async () => {
    const open = opened();
    render(<StudentRoom code="murphy-p3" />);
    await join('full');
    fireEvent.click(screen.getByRole('button', { name: 'Ask AI: Language' }));
    expect(open).toHaveBeenCalledTimes(1);
    const [url, target, features] = open.mock.calls[0] as unknown as [string, string, string];
    expect(url).toMatch(/^https:\/\/www\.google\.com\/search\?udm=50&q=/);
    expect([target, features]).toEqual(['_blank', 'noopener,noreferrer']);
    expect(query(open)).toMatch(
      /My home language is Spanish\. Ask your questions and explain in Spanish.*Excerpt: ">>> Welcome to science <<<"$/
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ask AI: Content' }));
    expect(new URL((open.mock.calls[1] as unknown as [string])[0]).searchParams.get('q')).toMatch(/high school tutor/);
  });

  it('asks for English only on an English-only link', async () => {
    localStorage.setItem('overheard.studentPrefs', JSON.stringify({ language: 'es' }));
    const open = opened();
    render(<StudentRoom code="murphy-p3-eng" />);
    await join('english-only');
    fireEvent.click(screen.getByRole('button', { name: 'Ask AI: Language' }));
    expect(query(open)).not.toContain('home language');
    expect(query(open)).toContain('explain in English only');
  });

  it('puts the buttons beside each phone caption, not inside the tap-to-read line', async () => {
    window.history.replaceState(null, '', '/?layout=phone');
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['es-MX']);
    const open = opened();
    try {
      render(<StudentRoom code="phonetest" />);
      await emit();
      const log = screen.getByRole('log', { name: /captions/i });
      const ask = within(log).getByRole('button', { name: 'Ask AI: Content' });
      expect(ask.closest('.oh-stream-line')).toBeNull();
      fireEvent.click(ask);
      expect(query(open)).toMatch(/Excerpt: ">>> Welcome to science <<<"$/);
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });

  it('lets a student hide the buttons, remembers it on this device, and brings them back', async () => {
    const { unmount } = render(<StudentRoom code="murphy-p3" />);
    await join('full');
    const toggle = screen.getByRole('checkbox', { name: 'Show Ask AI buttons' }) as HTMLInputElement;
    expect(toggle.checked).toBe(true);
    fireEvent.click(toggle);
    expect(screen.queryByRole('button', { name: 'Ask AI: Content' })).toBeNull();
    expect(JSON.parse(localStorage.getItem('overheard.studentPrefs')!).showAskAi).toBe(false);
    unmount();
    FakeEvents.instances = [];

    render(<StudentRoom code="murphy-p3" />);
    await join('full');
    const again = screen.getByRole('checkbox', { name: 'Show Ask AI buttons' }) as HTMLInputElement;
    expect(again.checked).toBe(false);
    expect(screen.queryByRole('button', { name: 'Ask AI: Language' })).toBeNull();
    fireEvent.click(again);
    expect(screen.getByRole('button', { name: 'Ask AI: Language' })).toBeTruthy();
    expect(JSON.parse(localStorage.getItem('overheard.studentPrefs')!).showAskAi).toBe(true);
  });

  it('has the same switch in the phone settings sheet', async () => {
    window.history.replaceState(null, '', '/?layout=phone');
    vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-US']);
    try {
      render(<StudentRoom code="phonetest" />);
      await emit();
      const log = screen.getByRole('log', { name: /captions/i });
      expect(within(log).getByRole('button', { name: 'Ask AI: Content' })).toBeTruthy();
      fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
      const sheet = screen.getByRole('dialog', { name: 'Settings' });
      fireEvent.click(within(sheet).getByRole('checkbox', { name: 'Show Ask AI buttons' }));
      expect(within(log).queryByRole('button', { name: 'Ask AI: Content' })).toBeNull();
      expect(JSON.parse(localStorage.getItem('overheard.studentPrefs')!).showAskAi).toBe(false);
    } finally {
      window.history.replaceState(null, '', '/');
    }
  });
});
