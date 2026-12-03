import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  buildDriveFileName,
  parseCutsceneJson,
  serializeCutscene,
  type CutsceneDocument,
} from './cutsceneSchema';

const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';
const DRIVE_FILES_API = 'https://www.googleapis.com/drive/v3/files';
const DRIVE_UPLOAD_API = 'https://www.googleapis.com/upload/drive/v3/files';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);

// Strictly in-memory OAuth access token cache (NEVER persisted to localStorage/sessionStorage)
let cachedDriveAccessToken: string | null = null;

export interface DriveCutsceneFileSummary {
  id: string;
  name: string;
  modifiedTime: string;
  size?: string;
  sceneNumber?: number;
  title?: string;
  usageSlot?: string;
}

export function subscribeGoogleDriveAuth(
  onUserChange: (user: User | null, hasToken: boolean) => void,
): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedDriveAccessToken = null;
    }
    onUserChange(user, Boolean(cachedDriveAccessToken));
  });
}

export function getCurrentGoogleUser(): User | null {
  return auth.currentUser;
}

export function hasDriveAccessToken(): boolean {
  return Boolean(cachedDriveAccessToken);
}

export async function signInWithGoogleDrive(): Promise<{ user: User; token: string }> {
  const provider = new GoogleAuthProvider();
  provider.addScope(DRIVE_SCOPE);
  provider.setCustomParameters({ prompt: 'select_account' });

  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const token = credential?.accessToken ?? null;
  if (!token) {
    throw new Error('Не удалось получить токен доступа Google Диска.');
  }
  cachedDriveAccessToken = token;
  return { user: result.user, token };
}

export async function signOutGoogleDrive(): Promise<void> {
  cachedDriveAccessToken = null;
  await signOut(auth);
}

async function ensureAccessToken(): Promise<string> {
  if (cachedDriveAccessToken) return cachedDriveAccessToken;
  const { token } = await signInWithGoogleDrive();
  return token;
}

async function driveFetch(url: string, init: RequestInit): Promise<Response> {
  let token = await ensureAccessToken();
  const buildHeaders = (t: string): HeadersInit => ({
    ...(init.headers ?? {}),
    Authorization: `Bearer ${t}`,
  });

  let res = await fetch(url, { ...init, headers: buildHeaders(token) });
  if (res.status === 401) {
    cachedDriveAccessToken = null;
    token = await ensureAccessToken();
    res = await fetch(url, { ...init, headers: buildHeaders(token) });
  }
  return res;
}

export async function listCutscenesFromDrive(): Promise<DriveCutsceneFileSummary[]> {
  const q = encodeURIComponent("name contains '.santa-scene.json' and trashed = false");
  const fields = encodeURIComponent(
    'files(id,name,modifiedTime,size,appProperties)',
  );
  const url = `${DRIVE_FILES_API}?q=${q}&fields=${fields}&orderBy=modifiedTime%20desc&pageSize=50`;
  const res = await driveFetch(url, { method: 'GET' });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Ошибка чтения Google Диска (${res.status}): ${errText.slice(0, 140)}`);
  }
  const data = (await res.json()) as {
    files?: Array<{
      id: string;
      name: string;
      modifiedTime?: string;
      size?: string;
      appProperties?: Record<string, string>;
    }>;
  };
  return (data.files ?? []).map((f) => ({
    id: f.id,
    name: f.name,
    modifiedTime: f.modifiedTime ?? '',
    size: f.size,
    sceneNumber: f.appProperties?.sceneNumber ? Number.parseInt(f.appProperties.sceneNumber, 10) : undefined,
    title: f.appProperties?.title,
    usageSlot: f.appProperties?.usageSlot,
  }));
}

export async function uploadCutsceneToDrive(
  doc: CutsceneDocument,
  existingFileId?: string,
): Promise<{ id: string; name: string }> {
  const fileName = buildDriveFileName(doc);
  const boundary = `santa_studio_${Math.random().toString(36).slice(2)}`;

  const metadata = {
    name: fileName,
    mimeType: 'application/json',
    description: `Кат-сцена #${doc.sceneNumber}: ${doc.title} (${doc.usageSlot})`,
    appProperties: {
      santaCutscene: '1',
      sceneNumber: String(doc.sceneNumber),
      usageSlot: doc.usageSlot,
      title: doc.title.slice(0, 100),
    },
  };

  const jsonBody = serializeCutscene({ ...doc, driveFileId: existingFileId ?? doc.driveFileId });

  const multipartBody = [
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    JSON.stringify(metadata),
    `--${boundary}`,
    'Content-Type: application/json; charset=UTF-8',
    '',
    jsonBody,
    `--${boundary}--`,
    '',
  ].join('\r\n');

  const isUpdate = Boolean(existingFileId);
  const url = isUpdate
    ? `${DRIVE_UPLOAD_API}/${encodeURIComponent(existingFileId!)}?uploadType=multipart&fields=id,name`
    : `${DRIVE_UPLOAD_API}?uploadType=multipart&fields=id,name`;

  const res = await driveFetch(url, {
    method: isUpdate ? 'PATCH' : 'POST',
    headers: {
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body: multipartBody,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Ошибка сохранения на Google Диск (${res.status}): ${errText.slice(0, 140)}`);
  }
  const saved = (await res.json()) as { id: string; name: string };
  return saved;
}

export async function downloadCutsceneFromDrive(fileId: string): Promise<CutsceneDocument> {
  const url = `${DRIVE_FILES_API}/${encodeURIComponent(fileId)}?alt=media`;
  const res = await driveFetch(url, { method: 'GET' });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Ошибка загрузки файла (${res.status}): ${errText.slice(0, 140)}`);
  }
  const raw = await res.text();
  const doc = parseCutsceneJson(raw);
  return { ...doc, driveFileId: fileId };
}

export async function deleteCutsceneFromDrive(fileId: string): Promise<void> {
  const url = `${DRIVE_FILES_API}/${encodeURIComponent(fileId)}`;
  const res = await driveFetch(url, { method: 'DELETE' });
  if (!res.ok && res.status !== 204) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Ошибка удаления файла (${res.status}): ${errText.slice(0, 140)}`);
  }
}
