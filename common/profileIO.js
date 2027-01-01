/**
 * プロフィールの JSON エクスポート／インポート（スキーマ検証・ホワイトリスト抽出）
 */
import { DEFAULT_USER_PROFILE, PREFECTURES } from './profileSchema.js';

export const PROFILE_EXPORT_APP = 'mypagefill';
export const PROFILE_SCHEMA_VERSION = 1;
export const MAX_IMPORT_FILE_BYTES = 1024 * 1024; // 1MB

const ALLOWED_PREFECTURES = new Set(['', ...PREFECTURES.map(p => p.name)]);

const ENUM_CONSTRAINTS = {
  'personal.gender': new Set(['', 'male', 'female', 'other']),
  'address.prefecture': ALLOWED_PREFECTURES,
  'education.schoolType': new Set(['university', 'graduate', 'doctor', 'junior_college', 'vocational']),
  'education.bunri': new Set(['bun', 'ri', 'other']),
  'education.graduationStatus': new Set(['expected', 'graduated']),
  'education.sonar.schoolTypeCategory': new Set(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'])
};

function isPlainObject(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

function deepCloneDefault(obj) {
  return JSON.parse(JSON.stringify(obj));
}

/**
 * DEFAULT_USER_PROFILE の構造をホワイトリストとして再帰的に検証・抽出する
 * - スキーマ外の未知キーは破棄
 * - 欠落キーは DEFAULT_USER_PROFILE の初期値で補完（完全置換用）
 * - リーフ値は string のみ許可、セレクト項目は許容値チェック
 */
export function sanitizeProfileBySchema(rawProfile, template = DEFAULT_USER_PROFILE, pathPrefix = '') {
  if (!isPlainObject(rawProfile)) {
    throw new Error(`プロフィールデータの形式が不正です（${pathPrefix || 'profile'}）。`);
  }

  const sanitized = {};

  for (const key of Object.keys(template)) {
    const fieldPath = pathPrefix ? `${pathPrefix}.${key}` : key;
    const defaultVal = template[key];
    const hasKey = Object.prototype.hasOwnProperty.call(rawProfile, key);

    if (isPlainObject(defaultVal)) {
      if (!hasKey || rawProfile[key] === undefined) {
        sanitized[key] = deepCloneDefault(defaultVal);
      } else {
        sanitized[key] = sanitizeProfileBySchema(rawProfile[key], defaultVal, fieldPath);
      }
      continue;
    }

    if (!hasKey || rawProfile[key] === undefined) {
      sanitized[key] = defaultVal;
      continue;
    }

    const val = rawProfile[key];
    if (typeof val !== 'string') {
      throw new Error(`文字列以外の不正な値が含まれています（${fieldPath}）。`);
    }

    const allowedSet = ENUM_CONSTRAINTS[fieldPath];
    if (allowedSet && !allowedSet.has(val)) {
      throw new Error(`許容されていない選択値が含まれています（${fieldPath}: "${val}"）。`);
    }

    sanitized[key] = val;
  }

  return sanitized;
}

/**
 * エクスポート用エンベロープオブジェクトを生成
 */
export function createExportEnvelope(profile, now = new Date()) {
  const sanitized = sanitizeProfileBySchema(profile || {});
  return {
    app: PROFILE_EXPORT_APP,
    schemaVersion: PROFILE_SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    profile: sanitized
  };
}

/**
 * エクスポート用の整形済み JSON 文字列を生成
 */
export function serializeProfileExport(profile, now = new Date()) {
  return `${JSON.stringify(createExportEnvelope(profile, now), null, 2)}\n`;
}

/**
 * エクスポート用デフォルトファイル名を生成 (mypagefill-profile-YYYYMMDD.json)
 */
export function buildExportFilename(now = new Date()) {
  const yyyy = String(now.getFullYear());
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `mypagefill-profile-${yyyy}${mm}${dd}.json`;
}

/**
 * インポートされた JSON 文字列を厳格に検証し、ホワイトリスト抽出したプロフィールを返す
 */
export function parseAndValidateProfileImport(jsonText) {
  if (typeof jsonText !== 'string') {
    throw new Error('ファイルの内容を読み取れませんでした。');
  }

  const byteSize = new TextEncoder().encode(jsonText).length;
  if (byteSize === 0) {
    throw new Error('ファイルが空です。');
  }
  if (byteSize > MAX_IMPORT_FILE_BYTES) {
    throw new Error('ファイルサイズが大きすぎます（上限 1MB）。');
  }

  let parsed;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('JSON ファイルの形式が正しくありません。');
  }

  if (!isPlainObject(parsed)) {
    throw new Error('JSON のルート構造が不正です。');
  }

  if (parsed.app !== PROFILE_EXPORT_APP) {
    throw new Error('MyPageFill のプロフィールファイルではありません（app 不一致）。');
  }

  if (typeof parsed.schemaVersion !== 'number' || !Number.isInteger(parsed.schemaVersion)) {
    throw new Error('スキーマバージョン（schemaVersion）が不正です。');
  }

  if (parsed.schemaVersion !== PROFILE_SCHEMA_VERSION) {
    throw new Error(`未対応のスキーマバージョンです（v${parsed.schemaVersion}）。`);
  }

  if (!isPlainObject(parsed.profile)) {
    throw new Error('プロフィールデータ（profile）が見つからないか形式が不正です。');
  }

  const profile = sanitizeProfileBySchema(parsed.profile);

  return {
    profile,
    meta: {
      app: parsed.app,
      schemaVersion: parsed.schemaVersion,
      exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : null
    }
  };
}
