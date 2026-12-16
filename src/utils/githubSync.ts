import {
  ClassContentPayload,
  Flashcard,
  Question,
  StudyState,
  SubjectId,
  Unit,
} from '../types/study';

export interface GithubSyncConfig {
  owner: string;
  repo: string;
  branch: string;
  path: string;
}

export const DEFAULT_GITHUB_CONFIG: GithubSyncConfig = {
  owner: 'jason650917-design',
  repo: 'grade6-final-review',
  branch: 'main',
  path: 'public/class-content.json',
};

export const DEFAULT_TEACHER_PIN = '1234';
export const TEACHER_TOKEN_STORAGE_KEY = 'g6_teacher_gh_token';
export const REMOTE_CACHE_STORAGE_KEY = 'g6_remote_class_content_v1';
export const TEACHER_SESSION_KEY = 'g6_teacher_unlocked';

/** Encode any UTF-8 string into standard Base64 without Latin1 limitations. */
export function encodeUtf8Base64(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/** Decode standard Base64 back into UTF-8 string (tolerates newlines in GitHub API). */
export function decodeUtf8Base64(b64: string): string {
  const clean = b64.replace(/\s+/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

function encodeBase64Url(str: string): string {
  return encodeUtf8Base64(str).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function decodeBase64Url(b64Url: string): string {
  const padded = b64Url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  return decodeUtf8Base64(padded + '='.repeat(padLen));
}

/** Hash teacher PIN using SHA-256 (with deterministic fallback if subtle is unavailable). */
export async function hashPin(pin: string): Promise<string> {
  const salted = `g6-final-review::${pin.trim()}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(salted);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic fallback for restricted non-secure contexts
  let h1 = 0x811c9dc5;
  for (let i = 0; i < salted.length; i += 1) {
    h1 ^= salted.charCodeAt(i);
    h1 = Math.imul(h1, 0x01000193);
  }
  return `fb-${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function verifyTeacherPin(
  inputPin: string,
  storedHash?: string,
): Promise<boolean> {
  const candidate = await hashPin(inputPin);
  if (storedHash) {
    return candidate === storedHash;
  }
  const defaultHash = await hashPin(DEFAULT_TEACHER_PIN);
  return candidate === defaultHash;
}

export function normalizeClassContent(raw: unknown): ClassContentPayload | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Partial<ClassContentPayload>;
  return {
    version: typeof obj.version === 'number' ? obj.version : 1,
    updatedAt: typeof obj.updatedAt === 'number' ? obj.updatedAt : 0,
    teacherPinHash: typeof obj.teacherPinHash === 'string' ? obj.teacherPinHash : undefined,
    customUnits: Array.isArray(obj.customUnits) ? obj.customUnits : [],
    customQuestions: Array.isArray(obj.customQuestions) ? obj.customQuestions : [],
    customFlashcards: Array.isArray(obj.customFlashcards) ? obj.customFlashcards : [],
    hiddenBuiltinQuestionIds: Array.isArray(obj.hiddenBuiltinQuestionIds)
      ? obj.hiddenBuiltinQuestionIds
      : [],
    customPublisherOverrides:
      obj.customPublisherOverrides && typeof obj.customPublisherOverrides === 'object'
        ? obj.customPublisherOverrides
        : {},
  };
}

/** Fetch shared class content from GitHub Raw (instant) with fallback to local ./class-content.json. */
export async function fetchClassContent(
  config: GithubSyncConfig = DEFAULT_GITHUB_CONFIG,
): Promise<ClassContentPayload | null> {
  const rawUrl = `https://raw.githubusercontent.com/${config.owner}/${config.repo}/${config.branch}/${config.path}?t=${Date.now()}`;
  try {
    const res = await fetch(rawUrl, { cache: 'no-store' });
    if (res.ok) {
      const json = await res.json();
      const normalized = normalizeClassContent(json);
      if (normalized) return normalized;
    }
  } catch {
    // Fall back to bundled static asset
  }

  try {
    const localRes = await fetch(`./class-content.json?t=${Date.now()}`, { cache: 'no-store' });
    if (localRes.ok) {
      const json = await localRes.json();
      return normalizeClassContent(json);
    }
  } catch {
    // Ignore offline fallback error
  }
  return null;
}

export interface MergedClassContent {
  customUnits: Unit[];
  customQuestions: Question[];
  customFlashcards: Flashcard[];
  hiddenBuiltinQuestionIds: string[];
  customPublisherOverrides: Partial<Record<SubjectId, string>>;
  remoteQuestionIds: Set<string>;
  remoteFlashcardIds: Set<string>;
  localDraftQuestionIds: Set<string>;
  localDraftFlashcardIds: Set<string>;
  hasUnpublishedChanges: boolean;
  pendingChangeCount: number;
}

/** Merge cloud-published class content with local teacher drafts and deletions. */
export function mergeClassContent(
  remote: ClassContentPayload | null,
  state: StudyState,
): MergedClassContent {
  const deletedRemoteQ = new Set(state.deletedRemoteQuestionIds ?? []);
  const deletedRemoteFc = new Set(state.deletedRemoteFlashcardIds ?? []);
  const deletedRemoteUnit = new Set(state.deletedRemoteUnitIds ?? []);

  const remoteUnits = (remote?.customUnits ?? []).filter((u) => !deletedRemoteUnit.has(u.id));
  const remoteQuestions = (remote?.customQuestions ?? []).filter(
    (q) => !deletedRemoteQ.has(q.id),
  );
  const remoteFlashcards = (remote?.customFlashcards ?? []).filter(
    (f) => !deletedRemoteFc.has(f.id),
  );

  const remoteQuestionIds = new Set((remote?.customQuestions ?? []).map((q) => q.id));
  const remoteFlashcardIds = new Set((remote?.customFlashcards ?? []).map((f) => f.id));

  const localDraftQuestionIds = new Set(state.customQuestions.map((q) => q.id));
  const localDraftFlashcardIds = new Set(state.customFlashcards.map((f) => f.id));
  const localUnitIds = new Set(state.customUnits.map((u) => u.id));

  const customUnits: Unit[] = [
    ...remoteUnits.filter((u) => !localUnitIds.has(u.id)),
    ...state.customUnits,
  ];
  const customQuestions: Question[] = [
    ...state.customQuestions,
    ...remoteQuestions.filter((q) => !localDraftQuestionIds.has(q.id)),
  ];
  const customFlashcards: Flashcard[] = [
    ...state.customFlashcards,
    ...remoteFlashcards.filter((f) => !localDraftFlashcardIds.has(f.id)),
  ];

  const hiddenBuiltinSet = new Set([
    ...(remote?.hiddenBuiltinQuestionIds ?? []),
    ...state.hiddenBuiltinQuestionIds,
  ]);
  const hiddenBuiltinQuestionIds = Array.from(hiddenBuiltinSet);

  const customPublisherOverrides: Partial<Record<SubjectId, string>> = {
    ...(remote?.customPublisherOverrides ?? {}),
    ...state.customPublisherOverrides,
  };

  const remoteHiddenSet = new Set(remote?.hiddenBuiltinQuestionIds ?? []);
  const extraHiddenCount = state.hiddenBuiltinQuestionIds.filter(
    (id) => !remoteHiddenSet.has(id),
  ).length;
  const publisherChanged = Object.entries(state.customPublisherOverrides).some(
    ([k, v]) => v && v !== remote?.customPublisherOverrides?.[k as SubjectId],
  );
  const pinChanged = Boolean(
    state.teacherPinHash && state.teacherPinHash !== remote?.teacherPinHash,
  );

  const pendingChangeCount =
    state.customQuestions.length +
    state.customFlashcards.length +
    state.customUnits.length +
    deletedRemoteQ.size +
    deletedRemoteFc.size +
    deletedRemoteUnit.size +
    extraHiddenCount +
    (publisherChanged ? 1 : 0) +
    (pinChanged ? 1 : 0);

  return {
    customUnits,
    customQuestions,
    customFlashcards,
    hiddenBuiltinQuestionIds,
    customPublisherOverrides,
    remoteQuestionIds,
    remoteFlashcardIds,
    localDraftQuestionIds,
    localDraftFlashcardIds,
    hasUnpublishedChanges: pendingChangeCount > 0,
    pendingChangeCount,
  };
}

/** Test whether a GitHub Personal Access Token has push access to the repository. */
export async function testGithubToken(
  token: string,
  config: GithubSyncConfig = DEFAULT_GITHUB_CONFIG,
): Promise<{ ok: boolean; message: string }> {
  const cleanToken = token.trim();
  if (!cleanToken) {
    return { ok: false, message: '請先輸入 GitHub Token' };
  }
  try {
    const res = await fetch(`https://api.github.com/repos/${config.owner}/${config.repo}`, {
      headers: {
        Authorization: `Bearer ${cleanToken}`,
        Accept: 'application/vnd.github+json',
      },
    });
    if (res.status === 401) {
      return { ok: false, message: 'Token 無效或已過期，請重新產生一組 Token。' };
    }
    if (res.status === 404) {
      return { ok: false, message: `找不到倉庫 ${config.owner}/${config.repo}，或 Token 權限不足。` };
    }
    if (!res.ok) {
      return { ok: false, message: `連線失敗（HTTP ${res.status}）` };
    }
    const data = (await res.json()) as { permissions?: { push?: boolean } };
    if (data.permissions && data.permissions.push === false) {
      return {
        ok: false,
        message: '此 Token 只有唯讀權限，請確認已勾選 Contents: Read and write 權限。',
      };
    }
    return { ok: true, message: '連線成功！此 Token 具備寫入權限，可以發佈給全班。' };
  } catch {
    return { ok: false, message: '無法連線至 GitHub，請確認網路連線正常。' };
  }
}

/** Publish ClassContentPayload directly to GitHub via Contents API. */
export async function publishClassContentToGithub(
  payload: ClassContentPayload,
  token: string,
  config: GithubSyncConfig = DEFAULT_GITHUB_CONFIG,
): Promise<{ commitUrl?: string; sha: string }> {
  const cleanToken = token.trim();
  if (!cleanToken) {
    throw new Error('請先輸入 GitHub Token 再發佈。');
  }

  const endpoint = `https://api.github.com/repos/${config.owner}/${config.repo}/contents/${config.path}`;
  const headers = {
    Authorization: `Bearer ${cleanToken}`,
    Accept: 'application/vnd.github+json',
    'Content-Type': 'application/json',
  };

  let existingSha: string | undefined;
  const getRes = await fetch(`${endpoint}?ref=${encodeURIComponent(config.branch)}`, {
    headers: {
      Authorization: `Bearer ${cleanToken}`,
      Accept: 'application/vnd.github+json',
    },
  });

  if (getRes.ok) {
    const fileMeta = (await getRes.json()) as { sha?: string };
    existingSha = fileMeta.sha;
  } else if (getRes.status === 401) {
    throw new Error('Token 無效或已過期，請重新檢查設定。');
  } else if (getRes.status === 403) {
    throw new Error('Token 權限不足，請確認 Fine-grained Token 已開啟 Contents: Read and write。');
  } else if (getRes.status !== 404) {
    throw new Error(`讀取雲端檔案失敗（HTTP ${getRes.status}）`);
  }

  const contentString = JSON.stringify(payload, null, 2) + '\n';
  const putRes = await fetch(endpoint, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      message: `chore: 更新班級期末考題庫與閃卡 (${new Date().toLocaleString('zh-TW')})`,
      content: encodeUtf8Base64(contentString),
      branch: config.branch,
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });

  if (putRes.status === 401 || putRes.status === 403) {
    throw new Error('寫入遭到拒絕：請確認 Token 具備 Contents: Read and write 權限。');
  }
  if (putRes.status === 409) {
    throw new Error('雲端檔案剛被其他人更新，請先按「重新同步雲端題庫」後再發佈一次。');
  }
  if (!putRes.ok) {
    const errText = await putRes.text().catch(() => '');
    throw new Error(`發佈失敗（HTTP ${putRes.status}）${errText ? `: ${errText.slice(0, 120)}` : ''}`);
  }

  const result = (await putRes.json()) as {
    content?: { sha?: string };
    commit?: { html_url?: string };
  };
  return {
    sha: result.content?.sha ?? '',
    commitUrl: result.commit?.html_url,
  };
}

export interface SharePackData {
  q: Question[];
  f: Flashcard[];
}

/** Encode questions & flashcards into a URL hash payload (#pack=...). */
export function encodeSharePack(questions: Question[], flashcards: Flashcard[]): string {
  const payload: SharePackData = { q: questions, f: flashcards };
  return encodeBase64Url(JSON.stringify(payload));
}

/** Decode a #pack=... hash or full URL back into questions & flashcards. */
export function decodeSharePack(hashOrUrl: string): SharePackData | null {
  try {
    const match = /#?pack=([A-Za-z0-9\-_]+)/.exec(hashOrUrl);
    if (!match) return null;
    const parsed = JSON.parse(decodeBase64Url(match[1])) as Partial<SharePackData>;
    const q = Array.isArray(parsed.q) ? parsed.q : [];
    const f = Array.isArray(parsed.f) ? parsed.f : [];
    if (q.length === 0 && f.length === 0) return null;
    return { q, f };
  } catch {
    return null;
  }
}
