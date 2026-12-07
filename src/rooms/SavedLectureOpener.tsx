import { useRef, useState } from 'react';
import { FileUp } from 'lucide-react';
import { OpenJsonFromDriveButton } from '../components/DriveLectureActions';
import type { PageText } from './pageText';
import { MAX_ROOM_FILE_BYTES, parseRoomJson } from './protocol';
import type { SavedLecture } from './offlineLecture';

/**
 * On a student link whose room isn't open: open the lecture file the teacher shared (from this
 * device or Google Drive) to read it here, offline, with this link's limits.
 */
export function SavedLectureOpener({
  page: { t, lang },
  onOpen,
}: {
  page: PageText;
  onOpen: (lecture: SavedLecture, name: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  return (
    <div className="room-saved-opener">
      <p>{t('openSavedHint')}</p>
      <div className="room-saved-actions">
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
