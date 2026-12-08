import React, { useRef, useState } from 'react';
import { Cloud, CloudDownload } from 'lucide-react';
import { formatLectureFilename } from '../rooms/LectureFiles';
import { parseRoomJson, roomJson, type LectureFile, type LectureState } from '../rooms/protocol';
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
import { offlineTitle, useOnline } from '../app/useOnline';
import { ui } from '../i18n/ui';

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
  confirmReplace = (name) => ui('driveLectureActions.replaceWhatIsOnScreen', { name }),
  onError,
  className,
  iconClassName,
  label = ui('driveLectureActions.openFromDrive'),
  busyLabel = ui('driveLectureActions.opening'),
  title = ui('driveLectureActions.openASavedOverheardJson'),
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
      title={online ? title : offlineTitle()}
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
    title={ui('driveLectureActions.openASavedOverheardLecture')}
    confirmReplace={(name) => ui('driveLectureActions.replaceTheCurrentLectureWith', { name })}
  />
);

interface DriveSaveDialogOptions {
  /** Builds the file's contents when the teacher confirms the save */
  getJson: () => string;
  /** Suggested file name each time the save dialog opens */
  fileName: () => string;
  /** Remembers the last file saved for this key, so the dialog can offer to update it */
  saveKey: string;
  onSaved?: (result: SaveLectureToDriveResult) => void;
  onError?: (message: string) => void;
}

/**
 * The Google Drive save dialog (folder, file name, update or new copy), opened by a button or by
 * another flow such as the end-of-lecture offer.
 */
export function useDriveSaveDialog({ getJson, fileName, saveKey, onSaved, onError }: DriveSaveDialogOptions) {
  const [modalOpen, setModalOpen] = useState(false);
  const [openingAuth, setOpeningAuth] = useState(false);
  const [busy, setBusy] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [account, setAccount] = useState<DriveAccount | null>(null);
  const [folder, setFolder] = useState<DriveFolderRef>(() => getDefaultDriveFolderSelection(null));
  const [lastSave, setLastSave] = useState<SavedDriveFile | null>(null);
  const [initialFileName, setInitialFileName] = useState(fileName);
  // The latest file name builder, for a dialog that opens after an awaited step
  const fileNameRef = useRef(fileName);
  fileNameRef.current = fileName;

  /**
   * Signs in first, while the click still counts as the teacher's (so Google's sign-in window
   * isn't blocked), then runs `prepare` (e.g. writing a summary) and opens the dialog.
   */
  const open = async (prepare?: () => Promise<void>) => {
    if (openingAuth) return;
    setOpeningAuth(true);
    onError?.('');
    setModalError(null);
    try {
      const activeAccount = await ensureDriveSession();
      await prepare?.();
      setAccount(activeAccount);
      setFolder(getDefaultDriveFolderSelection(activeAccount));
      setLastSave(getRoomDriveSave(saveKey, activeAccount));
      setInitialFileName(fileNameRef.current());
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

  const dialog = (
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
  );

  return { open, openingAuth, dialog };
}

interface SaveJsonToDriveControlProps extends DriveSaveDialogOptions {
  label?: string;
  title?: string;
  /** False while there is nothing to save */
  canSave: boolean;
  className?: string;
  iconClassName?: string;
}

/** Saves an OverHeard JSON file to Google Drive through the folder and file name dialog. */
export const SaveJsonToDriveControl: React.FC<SaveJsonToDriveControlProps> = ({
  label = ui('driveLectureActions.saveToDrive'),
  title = ui('driveLectureActions.saveThisJsonToGoogle'),
  canSave,
  className,
  iconClassName,
  ...options
}) => {
  const online = useOnline();
  const { open, openingAuth, dialog } = useDriveSaveDialog(options);
  if (!isGoogleDriveConfigured()) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (canSave) void open();
        }}
        disabled={openingAuth || !canSave || !online}
        className={className}
        title={online ? title : offlineTitle()}
      >
        <Cloud className={iconClassName ?? 'w-3.5 h-3.5'} aria-hidden="true" />
        <span>{openingAuth ? ui('driveLectureActions.connecting') : label}</span>
      </button>
      {dialog}
    </>
  );
};

interface SaveLectureToDriveControlProps {
  label?: string;
  title?: string;
  state: LectureFile;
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
  title = ui('driveLectureActions.saveThisLectureJsonTo'),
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
