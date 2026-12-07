import { useRef, useState } from 'react';
import { exportFileName } from '../lib/exportFileName';
import { ENGLISH_PAGE, type PageText } from './pageText';
import { MAX_ROOM_FILE_BYTES, parseRoomJson, roomJson, type LectureFileLinks, type LectureState } from './protocol';

/** Lecture exports (teacher and student): overheard_lecture[_<room>]_<YYYY-MM-DD>.json */
export function formatLectureFilename(roomCode?: string | null, date: Date = new Date()): string {
  return exportFileName('lecture', roomCode, date);
}

export function ExportLectureButton({
  state,
  roomCode,
  className,
  page = ENGLISH_PAGE,
}: {
  state: Pick<LectureState, 'entries' | 'selectedLangs'> & LectureFileLinks;
  roomCode?: string | null;
  className?: string;
  page?: PageText;
}) {
  const [error, setError] = useState<{ detail: string } | null>(null);
  return (
    <>
      <button
        type="button"
        className={className}
        disabled={state.entries.length === 0}
        onClick={() => {
          let json: string;
          try {
            json = roomJson(state);
            setError(null);
          } catch (err) {
            setError({ detail: err instanceof Error ? err.message : '' });
            return;
          }
          const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
          const link = document.createElement('a');
          link.href = url;
          link.download = formatLectureFilename(roomCode);
          link.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        }}
      >
        {page.t('exportJson')}
      </button>
      {/* The detail is written in English only */}
      {error && <span role="alert">{(page.lang === 'en' && error.detail) || page.t('exportFailed')}</span>}
    </>
  );
}

export function LectureFiles({
  state,
  onImport,
  roomCode,
  itemClassName,
}: {
  state: Pick<LectureState, 'entries' | 'selectedLangs'> & LectureFileLinks;
  onImport: (value: ReturnType<typeof parseRoomJson>) => void;
  roomCode?: string | null;
  itemClassName?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  return (
    <>
      <ExportLectureButton state={state} roomCode={roomCode} className={itemClassName} />
      <button type="button" className={itemClassName} onClick={() => input.current?.click()}>
        Import JSON
      </button>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        aria-label="Import lecture JSON"
        hidden
        onChange={async (event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (!file) return;
          try {
            if (file.size > MAX_ROOM_FILE_BYTES) throw new Error('Room file is too large (8 MB maximum).');
            const imported = parseRoomJson(await file.text());
            if (
              state.entries.length &&
              !window.confirm(
                'Replace this lecture with the imported file? Export JSON first to keep the current transcript.'
              )
            )
              return;
            onImport(imported);
            setError('');
          } catch (error) {
            setError(error instanceof Error ? error.message : 'Could not read room file.');
          }
        }}
      />
      {error && <span role="alert">{error}</span>}
    </>
  );
}
