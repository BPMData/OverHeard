import { describe, expect, it } from 'vitest';
import { BLOCKED_WORDS } from './blockedWords';
import { maskBlockedWords, withoutMaskedWords } from './maskWords';

describe('maskBlockedWords', () => {
  it('masks a blocked word, keeping its first letter and length', () => {
    expect(maskBlockedWords('what the fuck is that')).toBe('what the f*** is that');
    expect(maskBlockedWords('get cunt X')).toBe('get c*** X');
  });

  it('ignores case and keeps the original first letter', () => {
    expect(maskBlockedWords('Fuck that')).toBe('F*** that');
    expect(maskBlockedWords('WETBACKS')).toBe('W*******');
  });

  it('catches listed forms and a trailing possessive', () => {
    expect(maskBlockedWords('stop fucking around, fuckers')).toBe('stop f****** around, f******');
    expect(maskBlockedWords("the jew's and the jews")).toBe("the j**'s and the j***");
    expect(maskBlockedWords('motherfucker')).toBe('m***********');
  });

  it('leaves "dick" alone (the owner asked to keep it) but still masks "dickhead"', () => {
    expect(maskBlockedWords('Moby Dick, you dick, dicks')).toBe('Moby Dick, you dick, dicks');
    expect(maskBlockedWords('what a dickhead')).toBe('what a d*******');
  });

  it('masks "jewed" and "gypped" but not Egypt or gypsum', () => {
    expect(maskBlockedWords('he jewed me, I got gypped, total gyp')).toBe('he j**** me, I got g*****, total g**');
    expect(maskBlockedWords('Egypt, Egyptian, gypsum, Jewel')).toBe('Egypt, Egyptian, gypsum, Jewel');
  });

  it('masks Spanish and Portuguese swears and slurs, with or without accents', () => {
    expect(maskBlockedWords('¡Qué pendejo, cabrón!')).toBe('¡Qué p******, c*****!');
    expect(maskBlockedWords('no seas maricon, wey')).toBe('no seas m******, wey');
    expect(maskBlockedWords('Caralho, que porra é essa, viado?')).toBe('C******, que p**** é essa, v****?');
    expect(maskBlockedWords('foda-se, sapatão')).toBe('f***-se, s******');
    expect(maskBlockedWords('qué marica')).toBe('qué m*****');
  });

  it('leaves everyday Spanish and Portuguese words alone', () => {
    const innocent =
      'cono concha pico bicho pinche coger jota mariquita veado macaco polla computadora ' +
      'computador disputa reputación escuta cuidado naco zorra perra huevos chino negro preto pau ' +
      'boludo boluda';
    expect(maskBlockedWords(innocent)).toBe(innocent);
  });

  it('masks words next to punctuation, quotes and hyphens', () => {
    expect(maskBlockedWords('"shit!" he said, kick-ass.')).toBe('"s***!" he said, kick-a**.');
  });

  it('never touches innocent words that contain a blocked one (the Scunthorpe problem)', () => {
    const innocent = [
      'class',
      'assignment',
      'assess',
      'passage',
      'Dickens',
      'cocktail',
      'shiitake',
      'analysis',
      'Scunthorpe',
      'spices',
      'spicy',
      'Japan',
      'Japanese',
      'jewel',
      'jewelry',
      'raccoon',
      'Niger',
      'Nigeria',
      'Pakistan',
      'shell',
      'grass',
      'basement',
      'therapist',
      'cockpit',
      'Sussex',
      'hitch',
      'puttanesca',
    ];
    for (const word of innocent) expect(maskBlockedWords(`we read ${word} today`)).toBe(`we read ${word} today`);
  });

  it('leaves text without blocked words alone', () => {
    expect(maskBlockedWords('')).toBe('');
    expect(maskBlockedWords('open MIT App Inventor and get current X')).toBe('open MIT App Inventor and get current X');
  });

  it('works for every entry in the list', () => {
    for (const word of BLOCKED_WORDS) {
      const masked = maskBlockedWords(word);
      expect(masked, word).not.toBe(word);
      expect([...masked].length, word).toBe([...word].length);
    }
  });

  it('keeps the list lowercase and free of spaces', () => {
    for (const word of BLOCKED_WORDS) expect(word, word).toMatch(/^[\p{Ll}]+$/u);
  });
});

describe('withoutMaskedWords', () => {
  it('leaves masked words out of read-aloud text', () => {
    expect(withoutMaskedWords('what the f*** is that')).toBe('what the is that');
    expect(withoutMaskedWords('qué m****, ¿no?')).toBe('qué, ¿no?');
    expect(withoutMaskedWords("the j**'s book")).toBe('the book');
  });

  it('leaves ordinary text alone, single asterisks included', () => {
    expect(withoutMaskedWords('2 * 3 is six')).toBe('2 * 3 is six');
    expect(withoutMaskedWords('read the page')).toBe('read the page');
  });
});
