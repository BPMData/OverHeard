import React, { useState } from 'react';
import { Cloud, CloudDownload } from 'lucide-react';
import { formatLectureFilename } from '../rooms/LectureFiles';
import { parseRoomJson, roomJson, type LectureFileLinks, type LectureState } from '../rooms/protocol';
import { isGoogleDriveConfigured } from '../lib/googleConfig';
import {
  createDriveFolder,
  downloadDriveJsonFile,
  ensureDriveSession,
  friendlyGoogleError,
  getDefaultDriveFolderSelection,
  getRoomDriveSave,
  pickDriveFolder,
  pickDriveJsonFile,
  saveLectureJsonToDrive,
  setLastDriveFolder,
  switchGoogleAccount,
  type DriveAccount,
  type DriveFolderRef,
  type PickedDriveFile,
  type SavedDriveFile,
  type SaveLectureToDriveResult,
} from '../lib/googleDrive';
import { DriveSaveModal } from './DriveSaveModal';
import { OFFLINE_TITLE, useOnline } from '../app/useOnline';

type ParsedLecture = ReturnType<typeof parseRoomJson>;

interface OpenJsonFromDriveButtonProps<T> {
  /** Turns the downloaded file into what the caller imports; throws a readable error when it can't */
  parse: (content: string) => T;
  onImport: (imported: T, file: PickedDriveFile) => void;
  hasExistingEntries?: () => boolean;
  /** Asked before replacing what is on screen; gets the Drive file's name */
  confirmReplace?: (fileName: string) => string;
  onError?: (message: string) => void;
  className?: string;
  iconClassName?: string;
  label?: string;
  /** Shown while the file opens */
  busyLabel?: string;
  title?: string;
  pickerTitle?: string;
}

/** Picks an OverHeard JSON file in Google Drive and hands its parsed contents to the caller. */
export function OpenJsonFromDriveButton<T>({
  parse,
  onImport,
  hasExistingEntries,
  confirmReplace = (name) =>
    `Replace what is on screen with "${name}" from Google Drive? Export or save first to keep it.`,
  onError,
  className,
  iconClassName,
  label = 'Open from Drive',
  busyLabel = 'Opening...',
  title = 'Open a saved OverHeard JSON file from Google Drive',
  pickerTitle,
}: OpenJsonFromDriveButtonProps<T>) {
  const [busy, setBusy] = useState(false);
  const online = useOnline();
  if (!isGoogleDriveConfigured()) return null;

  const handleClick = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await ensureDriveSession();
      const picked = await pickDriveJsonFile(pickerTitle);
      if (!picked) return;
      const downloaded = await downloadDriveJsonFile(picked.id);
      const imported = parse(downloaded.content);
      if (hasExistingEntries?.() && !window.confirm(confirmReplace(downloaded.name))) {
        return;
      }
      onError?.('');
      onImport(imported, { ...picked, name: downloaded.name || picked.name });
    } catch (err) {
      onError?.(friendlyGoogleError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={() => void handleClick()}
      disabled={busy || !online}
      className={className}
      title={online ? title : OFFLINE_TITLE}
    >
      <CloudDownload className={iconClassName ?? 'w-3.5 h-3.5'} aria-hidden="true" />
      <span>{busy ? busyLabel : label}</span>
    </button>
  );
}

interface OpenFromDriveButtonProps {
  onImport: (imported: ParsedLecture, file: PickedDriveFile) => void;
  hasExistingEntries?: () => boolean;
  onError?: (message: string) => void;
  className?: string;
  iconClassName?: string;
  label?: string;
}

/** Opens a lecture JSON (the format Columns, Subtitle and Lecture export) from Google Drive. */
export const OpenFromDriveButton: React.FC<OpenFromDriveButtonProps> = (props) => (
  <OpenJsonFromDriveButton
    {...props}
    parse={parseRoomJson}
    title="Open a saved OverHeard lecture JSON file from Google Drive"
    confirmReplace={(name) =>
      `Replace the current lecture with "${name}" from Google Drive? Export or save first to keep the current transcript.`
    }
  />
);

interface SaveJsonToDriveControlProps {
  label?: string;
  title?: string;
  /** Builds the file's contents when the teacher confirms the save */
  getJson: () => string;
  /** False while there is nothing to save */
  canSave: boolean;
  /** Suggested file name each time the save dialog opens */
  fileName: () => string;
  /** Remembers the last file saved for this key, so the dialog can offer to update it */
  saveKey: string;
  onSaved?: (result: SaveLectureToDriveResult) => void;
  onError?: (message: string) => void;
  className?: string;
  iconClassName?: string;
}

/** Saves an OverHeard JSON file to Google Drive through the folder and file name dialog. */
export const SaveJsonToDriveControl: React.FC<SaveJsonToDriveControlProps> = ({
  label = 'Save to Drive',
  title = 'Save this JSON to Google Drive',
  getJson,
  canSave,
  fileName,
  saveKey,
  onSaved,
  onError,
  className,
  iconClassName,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [openingAuth, setOpeningAuth] = useState(false);
  const [busy, setBusy] = useState(false);
  const online = useOnline();
  const [modalError, setModalError] = useState<string | null>(null);
  const [account, setAccount] = useState<DriveAccount | null>(null);
  const [folder, setFolder] = useState<DriveFolderRef>(() => getDefaultDriveFolderSelection(null));
  const [lastSave, setLastSave] = useState<SavedDriveFile | null>(null);
  const [initialFileName, setInitialFileName] = useState(fileName);

  if (!isGoogleDriveConfigured()) return null;

  const handleOpenModal = async () => {
    if (openingAuth || !canSave) return;
    setOpeningAuth(true);
    onError?.('');
    setModalError(null);
    try {
      const activeAccount = await ensureDriveSession();
      setAccount(activeAccount);
      setFolder(getDefaultDriveFolderSelection(activeAccount));
      setLastSave(getRoomDriveSave(saveKey, activeAccount));
      setInitialFileName(fileName());
      setModalOpen(true);
    } catch (err) {
      onError?.(friendlyGoogleError(err));
    } finally {
      setOpeningAuth(false);
    }
  };

  const handleChangeFolder = async () => {
    setBusy(true);
    setModalError(null);
    try {
      const picked = await pickDriveFolder();
      if (picked) {
        setFolder(picked);
        setLastDriveFolder(picked, account);
      }
    } catch (err) {
      setModalError(friendlyGoogleError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleCreateFolder = async (name: string) => {
    setBusy(true);
    setModalError(null);
    try {
      const created = await createDriveFolder(name, 'root');
      setFolder(created);
      setLastDriveFolder(created, account);
    } catch (err) {
      setModalError(friendlyGoogleError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSwitchAccount = async () => {
    setBusy(true);
    setModalError(null);
    try {
      const nextAccount = await switchGoogleAccount();
      setAccount(nextAccount);
      setFolder(getDefaultDriveFolderSelection(nextAccount));
      setLastSave(getRoomDriveSave(saveKey, nextAccount));
    } catch (err) {
      setModalError(friendlyGoogleError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async (fileName: string, mode: 'update' | 'new-copy') => {
    setBusy(true);
    setModalError(null);
    try {
      const result = await saveLectureJsonToDrive({
        fileName,
        jsonContent: getJson(),
        folder,
        saveKey,
        updateFileId: mode === 'update' ? lastSave?.id : undefined,
        account,
      });
      setFolder(result.folder);
      setLastSave(result.file);
      setModalOpen(false);
      onSaved?.(result);
    } catch (err) {
      setModalError(friendlyGoogleError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleOpenModal()}
        disabled={openingAuth || !canSave || !online}
        className={className}
        title={online ? title : OFFLINE_TITLE}
      >
        <Cloud className={iconClassName ?? 'w-3.5 h-3.5'} aria-hidden="true" />
        <span>{openingAuth ? 'Connecting...' : label}</span>
      </button>

      <DriveSaveModal
        open={modalOpen}
        initialFileName={initialFileName}
        folder={folder}
        account={account}
        lastSave={lastSave}
        busy={busy}
        error={modalError}
        onChangeFolder={handleChangeFolder}
        onCreateFolder={handleCreateFolder}
        onSwitchAccount={handleSwitchAccount}
        onConfirm={handleConfirm}
        onClose={() => {
          if (!busy) setModalOpen(false);
        }}
      />
    </>
  );
};

interface SaveLectureToDriveControlProps {
  label?: string;
  title?: string;
  state: Pick<LectureState, 'entries' | 'selectedLangs'> & LectureFileLinks;
  roomCode?: string | null;
  /** Defaults to the room code, or "local" without one */
  saveKey?: string;
  onSaved?: (result: SaveLectureToDriveResult) => void;
  onError?: (message: string) => void;
  className?: string;
  iconClassName?: string;
}

/** Saves a lecture JSON (the format Columns, Subtitle and Lecture export) to Google Drive. */
export const SaveLectureToDriveControl: React.FC<SaveLectureToDriveControlProps> = ({
  state,
  roomCode,
  saveKey,
  title = 'Save this lecture JSON to Google Drive',
  ...rest
}) => (
  <SaveJsonToDriveControl
    {...rest}
    title={title}
    getJson={() => roomJson(state)}
    canSave={state.entries.length > 0}
    fileName={() => formatLectureFilename(roomCode)}
    saveKey={saveKey ?? (roomCode?.trim() || 'local')}
  />
);
