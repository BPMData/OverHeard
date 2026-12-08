import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { ENGLISH_UI } from './en';
import { setUiLanguage, ui, uiLanguage, uiPlural, uiRich } from './ui';

afterEach(() => setUiLanguage('en'));

describe('ui', () => {
  it('fills in placeholders', () => {
    expect(ui('googleDrive.openedFromDrive', { name: 'Biology.json' })).toBe(
      'Opened "Biology.json" from Google Drive.'
    );
  });

  it('uses a translation, and English for lines the translation leaves out or leaves blank', () => {
    setUiLanguage('es', { 'guidedTour.next': 'Siguiente', 'guidedTour.back': '  ' });
    expect(uiLanguage()).toBe('es');
    expect(ui('guidedTour.next')).toBe('Siguiente');
    expect(ui('guidedTour.back')).toBe('Back');
    expect(ui('guidedTour.done')).toBe('Done');
  });
});

describe('uiPlural', () => {
  it('picks the line for the count', () => {
    expect(uiPlural('bringOverOffer.youSaidLines', 1)).toBe('You said 1 line before switching to Lecture.');
    expect(uiPlural('bringOverOffer.youSaidLines', 4)).toBe('You said 4 lines before switching to Lecture.');
  });

  it("uses a language's own plural forms when the translation has them", () => {
    setUiLanguage('uk', {
      'storageManager.installed.one': '{count} встановлено (one)',
      'storageManager.installed.few': '{count} встановлено (few)',
      'storageManager.installed.other': '{count} встановлено (other)',
    });
    expect(uiPlural('storageManager.installed', 1)).toBe('1 встановлено (one)');
    expect(uiPlural('storageManager.installed', 3)).toBe('3 встановлено (few)');
    // "many" isn't in this translation, so it falls back to .other
    expect(uiPlural('storageManager.installed', 5)).toBe('5 встановлено (other)');
  });
});

describe('uiRich', () => {
  it('wraps tagged words and fills in values, even inside a tag', () => {
    const html = renderToStaticMarkup(
      <p>
        {uiRich('driveSaveModal.savedCopyExists', { name: 'Notes.json', folder: 'My Drive' }, [
          <b>{null}</b>,
          <i>{null}</i>,
        ])}
      </p>
    );
    expect(html).toBe('<p>A saved copy named <b>Notes.json</b> already exists in <i>My Drive</i>.</p>');
  });

  it('lets a translation move the tags', () => {
    setUiLanguage('xx', { 'driveSaveModal.savedCopyExists': 'In <1>{folder}</1> is <0>{name}</0> already.' });
    const html = renderToStaticMarkup(
      <p>{uiRich('driveSaveModal.savedCopyExists', { name: 'A', folder: 'B' }, [<b>{null}</b>, <i>{null}</i>])}</p>
    );
    expect(html).toBe('<p>In <i>B</i> is <b>A</b> already.</p>');
  });
});

describe('the English table', () => {
  const entries = Object.entries(ENGLISH_UI as Record<string, string>);

  it('closes every tag it opens', () => {
    const broken = entries.filter(([, text]) => {
      const opened = [...text.matchAll(/<(\d+)>/g)].map((m) => m[1]).sort();
      const closed = [...text.matchAll(/<\/(\d+)>/g)].map((m) => m[1]).sort();
      return opened.join() !== closed.join();
    });
    expect(broken).toEqual([]);
  });

  it('has a .one line and an .other line for every counted line', () => {
    const keys = new Set(entries.map(([key]) => key));
    const missing = [...keys]
      .filter((key) => /\.(one|other)$/.test(key))
      .map((key) => key.replace(/\.(one|other)$/, ''))
      .filter((base) => !keys.has(`${base}.one`) || !keys.has(`${base}.other`));
    expect(missing).toEqual([]);
  });

  it('has no blank lines or stray spaces at either end', () => {
    expect(entries.filter(([, text]) => !text.trim() || text !== text.trim())).toEqual([]);
  });
});
