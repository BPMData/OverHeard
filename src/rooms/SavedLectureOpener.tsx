import { useRef, useState } from 'react';
import { FileUp } from 'lucide-react';
import { OpenJsonFromDriveButton } from '../components/DriveLectureActions';
import type { PageText } from './pageText';
import { MAX_ROOM_FILE_BYTES, parseRoomJson } from './protocol';
import type { SavedLecture } from './offlineLecture';

/**
 * Open the lecture file the teacher shared (from this device or Google Drive) to read it here,
 * offline, with this link's limits. A banner with a hint when the room isn't open; `compact`
 * (just the two buttons) in the toolbar while the room is open, for reading a past lecture.
 */
export function SavedLectureOpener({
  page: { t, lang },
  onOpen,
  compact = false,
}: {
  page: PageText;
  onOpen: (lecture: SavedLecture, name: string) => void;
  compact?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  return (
    <div className={compact ? 'room-saved-opener is-compact' : 'room-saved-opener'}>
      {!compact && <p>{t('openSavedHint')}</p>}
      <div className="room-saved-actions" data-tour="student-open">
        <button type="button" className="inline-flex items-center gap-1.5" onClick={() => input.current?.click()}>
          <FileUp className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t('openSavedFile')}</span>
        </button>
        <OpenJsonFromDriveButton
          className="inline-flex items-center gap-1.5"
          label={t('openSavedDrive')}
          busyLabel={t('openingFile')}
          title={t('openSavedDrive')}
          parse={parseRoomJson}
          onImport={(lecture, file) => onOpen(lecture, file.name)}
          // Google's error detail is in English only
          onError={(message) => setError(message && ((lang === 'en' && message) || t('openSavedFailed')))}
        />
      </div>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        aria-label={t('openSavedFile')}
        hidden
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (!file) return;
          try {
            if (file.size > MAX_ROOM_FILE_BYTES) throw new Error('too large');
            const lecture = parseRoomJson(await file.text());
            setError('');
            onOpen(lecture, file.name);
          } catch {
            setError(t('openSavedFailed'));
          }
        }}
      />
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
