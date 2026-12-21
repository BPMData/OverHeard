// @vitest-environment jsdom
// Columns with a speaker who talks another language than English (docs/SOURCE-LANGUAGE.md)
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useCaptionTranscript } from './useCaptionTranscript';
import { languagesWithSpoken, SpeakerLanguagePicker } from '../components/SpeakerLanguagePicker';
import type { ConversationLanguage, LanguageCode } from '../types';

afterEach(cleanup);

function setup(
  spokenLang: ConversationLanguage,
  fetchMT: (text: string, lang: string, source?: string) => Promise<string>
) {
  const selectedLangs: LanguageCode[] = ['pt', 'es'];
  return renderHook(
    ({ spoken }) =>
      useCaptionTranscript({
        selectedLangs,
        selectedLangsRef: { current: selectedLangs },
        stopColumnPlayback: () => {},
        fetchMT: fetchMT as never,
        spokenLang: spoken,
      }),
    { initialProps: { spoken: spokenLang } }
  );
}

describe('Columns heard in another language', () => {
  it('shows the words as said at once, then their English, then the other languages from that English', async () => {
    let english: (text: string) => void = () => {};
    const fetchMT = vi.fn((text: string, lang: string, source = 'en') =>
      lang === 'en'
        ? new Promise<string>((resolve) => (english = resolve))
        : Promise.resolve(`${lang}<${source}:${text}`)
    );
    const { result } = setup('pt', fetchMT);
    act(() => result.current.handleFinalizedPhrase('Abram o livro'));
    expect(result.current.segments[0]).toMatchObject({
      english: '',
      heard: { lang: 'pt', text: 'Abram o livro' },
      translations: { pt: 'Abram o livro' },
      status: 'translating',
    });
    expect(fetchMT).toHaveBeenCalledWith('Abram o livro', 'en', 'pt');
    await act(async () => english('Open the book'));
    await act(async () => Promise.resolve());
    expect(result.current.segments[0]).toMatchObject({
      english: 'Open the book',
      translations: { pt: 'Abram o livro', es: 'es<en:Open the book' },
      status: 'done',
    });
    // Portuguese is the words as said, never a translation
    expect(fetchMT).not.toHaveBeenCalledWith(expect.anything(), 'pt', expect.anything());
    expect(result.current.exportState.entries[0]).toMatchObject({
      english: 'Open the book',
      heard: { lang: 'pt', text: 'Abram o livro' },
      translations: { pt: 'Abram o livro' },
    });
  });

  it('keeps the words as said when the English is corrected', async () => {
    const fetchMT = vi.fn(async (text: string, lang: string) => (lang === 'en' ? 'Open the book' : `${lang}:${text}`));
    const { result } = setup('pt', fetchMT);
    await act(async () => result.current.handleFinalizedPhrase('Abram o livro'));
    await act(async () => result.current.editSegment(result.current.segments[0].id, 'Open your books'));
    expect(result.current.segments[0]).toMatchObject({
      english: 'Open your books',
      translations: { pt: 'Abram o livro', es: 'es:Open your books' },
      edited: true,
    });
  });

  it('keeps typed test lines in English', async () => {
    const fetchMT = vi.fn(async (text: string, lang: string) => `${lang}:${text}`);
    const { result } = setup('pt', fetchMT);
    await act(async () => result.current.handleFinalizedPhrase('Hello class', { typed: true }));
    expect(result.current.segments[0]).toMatchObject({
      english: 'Hello class',
      translations: { pt: 'pt:Hello class' },
    });
    expect(result.current.segments[0].heard).toBeUndefined();
  });

  it('keeps the line when its English never comes', async () => {
    const fetchMT = vi.fn((_text: string, lang: string) =>
      lang === 'en' ? Promise.reject(new Error('offline')) : Promise.resolve('x')
    );
    const { result } = setup('pt', fetchMT);
    await act(async () => result.current.handleFinalizedPhrase('Bom dia'));
    await act(async () => Promise.resolve());
    expect(result.current.segments[0]).toMatchObject({ english: 'Bom dia', heard: { lang: 'pt', text: 'Bom dia' } });
  });

  it('shows the live words in their own column and their English in the English one', async () => {
    const fetchMT = vi.fn(async (text: string, lang: string) => `${lang}:${text}`);
    const { result } = setup('pt', fetchMT);
    act(() => result.current.setInterimTranscript('Bom'));
    expect(result.current.liveTranslations.pt).toBe('Bom');
    await vi.waitFor(() => expect(result.current.liveEnglish).toBe('en:Bom'));
  });
});

describe('the speaker language picker', () => {
  it('joins the caption languages first, and English never does', () => {
    expect(languagesWithSpoken(['es', 'ar', 'zh'], 'pt')).toEqual(['pt', 'es', 'ar']);
    const langs: LanguageCode[] = ['pt', 'es'];
    expect(languagesWithSpoken(langs, 'pt')).toBe(langs);
    expect(languagesWithSpoken(langs, 'en')).toBe(langs);
  });

  it('explains itself from the ⓘ, for English and for another language', () => {
    const onChange = vi.fn();
    const { rerender } = render(<SpeakerLanguagePicker value="en" onChange={onChange} />);
    const select = screen.getByRole('combobox', { name: "Speaker's language" });
    expect(screen.getByRole('tooltip', { hidden: true }).textContent).toMatch(/person at the microphone/);
    expect(select.getAttribute('aria-describedby')).toBe(screen.getByRole('tooltip', { hidden: true }).id);
    fireEvent.click(screen.getByRole('button', { name: 'What does Speaker mean?' }));
    expect(screen.getByRole('tooltip', { hidden: true }).className).toContain('is-open');
    fireEvent.change(select, { target: { value: 'pt' } });
    expect(onChange).toHaveBeenCalledWith('pt');
    rerender(<SpeakerLanguagePicker value="pt" onChange={onChange} />);
    expect(screen.getByRole('tooltip', { hidden: true }).textContent).toMatch(/listens in Portuguese/);
  });
});

describe('bringing Columns lines over to Lecture', () => {
  it('keeps the words as said', async () => {
    const { segmentsToLectureEntries } = await import('./columnsToLecture');
    const [entry] = segmentsToLectureEntries(
      [
        {
          id: 1,
          timestamp: '10:00:00',
          english: 'Good morning',
          translations: {},
          status: 'done',
          heard: { lang: 'pt', text: 'Bom dia' },
        },
      ],
      ['es']
    );
    expect(entry).toMatchObject({ english: 'Good morning', heard: { lang: 'pt', text: 'Bom dia' } });
    expect(entry.translations.pt).toBe('Bom dia');
  });
});
