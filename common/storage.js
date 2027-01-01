/**
 * Chrome Storage を安全かつ便利に扱うためのラッパーモジュール
 */
import { DEFAULT_USER_PROFILE } from './profileSchema.js';

const STORAGE_KEY_PROFILE = 'user_profile';

/**
 * 共通プロフィールを取得
 * @returns {Promise<typeof DEFAULT_USER_PROFILE>}
 */
export async function getProfile() {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    return new Promise((resolve) => {
      chrome.storage.local.get([STORAGE_KEY_PROFILE], (result) => {
        const saved = result[STORAGE_KEY_PROFILE];
        if (!saved) {
          resolve(JSON.parse(JSON.stringify(DEFAULT_USER_PROFILE)));
        } else {
          // デフォルト値とマージして欠落フィールドを防ぐ
          resolve(deepMerge(DEFAULT_USER_PROFILE, saved));
        }
      });
    });
  } else if (typeof localStorage !== 'undefined') {
    const raw = localStorage.getItem(STORAGE_KEY_PROFILE);
    if (!raw) return JSON.parse(JSON.stringify(DEFAULT_USER_PROFILE));
    try {
      return deepMerge(DEFAULT_USER_PROFILE, JSON.parse(raw));
    } catch {
      return JSON.parse(JSON.stringify(DEFAULT_USER_PROFILE));
    }
  }
  return JSON.parse(JSON.stringify(DEFAULT_USER_PROFILE));
}

/**
 * 共通プロフィールを保存
 * @param {Object} profile 
 * @returns {Promise<void>}
 */
export async function saveProfile(profile) {
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    return new Promise((resolve, reject) => {
      chrome.storage.local.set({ [STORAGE_KEY_PROFILE]: profile }, () => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
        } else {
          resolve();
        }
      });
    });
  } else if (typeof localStorage !== 'undefined') {
    localStorage.setItem(STORAGE_KEY_PROFILE, JSON.stringify(profile));
  }
}

/**
 * プロフィールを初期値にリセット
 */
export async function resetProfile() {
  return saveProfile(DEFAULT_USER_PROFILE);
}

/**
 * ネストされたオブジェクトのディープマージ
 */
function deepMerge(target, source) {
  const output = { ...target };
  if (isObject(target) && isObject(source)) {
    Object.keys(source).forEach(key => {
      if (isObject(source[key])) {
        if (!(key in target)) {
          Object.assign(output, { [key]: source[key] });
        } else {
          output[key] = deepMerge(target[key], source[key]);
        }
      } else {
        Object.assign(output, { [key]: source[key] });
      }
    });
  }
  return output;
}

function isObject(item) {
  return (item && typeof item === 'object' && !Array.isArray(item));
}
