import { ui } from '../i18n/ui';
import type { PageText } from './pageText';
import type { RoomCodeProblem } from './protocol';

/** The characters a code can't have, as people read them: “.”, “!”, spaces */
function listCharacters(characters: readonly string[], space: string): string {
  const shown: string[] = [];
  for (const character of characters) {
    const label = /\s/.test(character) ? space : `“${character}”`;
    if (!shown.includes(label)) shown.push(label);
  }
  return shown.join(', ');
}

/** What's wrong with a room or link code, in the teacher page's language */
export function roomCodeProblemText(problem: RoomCodeProblem): string {
  switch (problem.kind) {
    case 'characters':
      return ui('roomCode.notAllowed', { characters: listCharacters(problem.characters, ui('roomCode.spaces')) });
    case 'length':
      return ui('roomCode.length', { length: problem.length });
    case 'start':
      return ui('roomCode.start');
    case 'reserved':
      return ui('roomCode.reserved', { code: problem.code });
  }
}

/** The same message on the student page, in its own language */
export function roomCodeProblemPageText(problem: RoomCodeProblem, { t }: PageText): string {
  switch (problem.kind) {
    case 'characters':
      return t('roomCodeNotAllowed', { characters: listCharacters(problem.characters, t('roomCodeSpaces')) });
    case 'length':
      return t('roomCodeLength', { length: problem.length });
    case 'start':
      return t('roomCodeStart');
    case 'reserved':
      return t('roomCodeReserved', { code: problem.code });
  }
}
