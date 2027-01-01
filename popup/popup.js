/**
 * ポップアップ画面のUIコントローラー
 */
import { PREFECTURES, DEFAULT_USER_PROFILE } from '../common/profileSchema.js';
import { getProfile, saveProfile } from '../common/storage.js';
import {
  serializeProfileExport,
  buildExportFilename,
  parseAndValidateProfileImport,
  MAX_IMPORT_FILE_BYTES
} from '../common/profileIO.js';

let pendingImport = null;

document.addEventListener('DOMContentLoaded', async () => {
  initPrefecturesSelect();
  initTabs();
  await initStandaloneAndQueryState();
  await loadProfileIntoForm();
  await detectCurrentSite();

  // 学校種別変更時に出身大学欄の表示切替
  const schoolTypeSelect = document.getElementById('p_schoolType');
  schoolTypeSelect.addEventListener('change', (e) => {
    toggleUndergradVisibility(e.target.value);
  });

  // プロフィール保存ハンドラ
  const profileForm = document.getElementById('profileForm');
  profileForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    await handleSaveProfile();
  });

  // エクスポート／インポートハンドラ
  initPortabilityHandlers();

  // 自動入力ボタンハンドラ
  const autofillBtn = document.getElementById('autofillBtn');
  autofillBtn.addEventListener('click', handleAutofill);
});

/**
 * 都道府県プルダウンの生成
 */
function initPrefecturesSelect() {
  const select = document.getElementById('p_prefecture');
  PREFECTURES.forEach(p => {
    const opt = document.createElement('option');
    opt.value = p.name;
    opt.textContent = p.name;
    select.appendChild(opt);
  });
}

/**
 * タブ切り替え初期化
 */
function initTabs() {
  const tabs = document.querySelectorAll('.nav-tab');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      const targetId = tab.getAttribute('data-tab');
      if (targetId) activateTab(targetId);
    });
  });
}

function activateTab(tabId) {
  const tabs = document.querySelectorAll('.nav-tab');
  tabs.forEach(t => {
    t.classList.toggle('active', t.getAttribute('data-tab') === tabId);
  });
  document.querySelectorAll('.tab-pane').forEach(p => {
    p.classList.toggle('active', p.id === tabId);
  });
}

/**
 * 拡張機能ポップアップ上か、通常タブ（スタンドアロン表示）かを判定
 */
async function isExtensionPopupContext() {
  if (typeof chrome === 'undefined' || !chrome.tabs?.create) return false;
  if (window.location.protocol !== 'chrome-extension:') return false;

  const params = new URLSearchParams(window.location.search);
  if (params.get('mode') === 'import' || params.get('standalone') === '1') {
    return false;
  }

  if (typeof chrome.tabs.getCurrent === 'function') {
    try {
      const currentTab = await chrome.tabs.getCurrent();
      return !currentTab;
    } catch {
      return window.innerWidth <= 500;
    }
  }
  return window.innerWidth <= 500;
}

/**
 * クエリパラメータ・別タブ起動時の初期表示調整
 */
async function initStandaloneAndQueryState() {
  const params = new URLSearchParams(window.location.search);
  const tabParam = params.get('tab');
  const modeParam = params.get('mode');

  const isPopup = await isExtensionPopupContext();
  if (!isPopup && (modeParam === 'import' || params.get('standalone') === '1' || window.location.protocol === 'chrome-extension:')) {
    document.body.classList.add('standalone-tab');
  }

  if (tabParam === 'profile' || modeParam === 'import') {
    activateTab('profileTab');
  }

  if (modeParam === 'import') {
    showPortabilityStatus('「インポート (.json)」を押して JSON ファイルを選択してください。', 'info');
    document.getElementById('importProfileBtn')?.focus();
  }
}

/**
 * プロフィール エクスポート／インポートのイベント登録
 */
function initPortabilityHandlers() {
  const exportBtn = document.getElementById('exportProfileBtn');
  const importBtn = document.getElementById('importProfileBtn');
  const fileInput = document.getElementById('importFileInput');
  const confirmBtn = document.getElementById('confirmImportBtn');
  const cancelBtn = document.getElementById('cancelImportBtn');

  exportBtn?.addEventListener('click', handleExportProfile);

  importBtn?.addEventListener('click', async () => {
    if (await isExtensionPopupContext()) {
      const importUrl = chrome.runtime.getURL('popup/popup.html?tab=profile&mode=import');
      await chrome.tabs.create({ url: importUrl });
      return;
    }
    hideImportConfirm();
    clearPortabilityStatus();
    fileInput?.click();
  });

  fileInput?.addEventListener('change', handleImportFileSelected);
  confirmBtn?.addEventListener('click', handleConfirmImport);
  cancelBtn?.addEventListener('click', () => {
    pendingImport = null;
    hideImportConfirm();
    showPortabilityStatus('インポートをキャンセルしました。', 'info');
  });
}

/**
 * 保存済みプロフィールを JSON ファイルとしてエクスポート
 */
async function handleExportProfile() {
  hideImportConfirm();
  try {
    const profile = await getProfile();
    const now = new Date();
    const jsonText = serializeProfileExport(profile, now);
    const filename = buildExportFilename(now);

    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    showPortabilityStatus(`✓ ${filename} をエクスポートしました。`, 'success');
  } catch (err) {
    console.error('Export failed:', err);
    showPortabilityStatus(`エクスポートに失敗しました: ${err.message}`, 'error');
  }
}

/**
 * ファイル選択時の読み込み・検証・上書き確認表示
 */
async function handleImportFileSelected(event) {
  const input = event.target;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;

  pendingImport = null;
  hideImportConfirm();

  if (file.size > MAX_IMPORT_FILE_BYTES) {
    showPortabilityStatus('ファイルサイズが大きすぎます（上限 1MB）。', 'error');
    return;
  }

  try {
    const text = await file.text();
    const { profile, meta } = parseAndValidateProfileImport(text);
    pendingImport = { profile, meta, fileName: file.name };
    showImportConfirm(file.name, profile);
    clearPortabilityStatus();
  } catch (err) {
    console.error('Import validation failed:', err);
    showPortabilityStatus(`インポートエラー: ${err.message}`, 'error');
  }
}

/**
 * 確認後の完全置換インポート実行
 */
async function handleConfirmImport() {
  if (!pendingImport) return;
  const { profile, fileName } = pendingImport;

  try {
    await saveProfile(profile);
    await loadProfileIntoForm();
    pendingImport = null;
    hideImportConfirm();
    showPortabilityStatus(`✓ ${fileName} からプロフィールを上書きインポートしました。`, 'success');
  } catch (err) {
    console.error('Import save failed:', err);
    showPortabilityStatus(`保存に失敗しました: ${err.message}`, 'error');
  }
}

function showImportConfirm(fileName, profile) {
  const box = document.getElementById('importConfirmBox');
  const metaEl = document.getElementById('importConfirmMeta');
  if (!box || !metaEl) return;

  const fullName = [profile.personal?.lastName, profile.personal?.firstName].filter(Boolean).join(' ');
  const email = profile.contact?.email || '';
  const details = [`ファイル: ${fileName}`];
  if (fullName) details.push(`氏名: ${fullName}`);
  if (email) details.push(`メール: ${email}`);

  metaEl.textContent = details.join(' / ');
  box.classList.remove('hidden');
}

function hideImportConfirm() {
  document.getElementById('importConfirmBox')?.classList.add('hidden');
}

function showPortabilityStatus(text, type = 'info') {
  const box = document.getElementById('portabilityStatus');
  if (!box) return;
  box.className = `status-box ${type}`;
  box.textContent = text;
}

function clearPortabilityStatus() {
  const box = document.getElementById('portabilityStatus');
  if (!box) return;
  box.className = 'status-box hidden';
  box.textContent = '';
}

/**
 * ストレージからプロフィールを読み込んでフォームに反映
 */
async function loadProfileIntoForm() {
  const profile = await getProfile();

  // personal
  setVal('p_lastName', profile.personal.lastName);
  setVal('p_firstName', profile.personal.firstName);
  setVal('p_lastNameKana', profile.personal.lastNameKana);
  setVal('p_firstNameKana', profile.personal.firstNameKana);
  setVal('p_gender', profile.personal.gender);
  setVal('p_birthYear', profile.personal.birthYear);
  setVal('p_birthMonth', profile.personal.birthMonth);
  setVal('p_birthDay', profile.personal.birthDay);

  // address
  setVal('p_postalCode1', profile.address.postalCode1);
  setVal('p_postalCode2', profile.address.postalCode2);
  setVal('p_prefecture', profile.address.prefecture);
  setVal('p_cityAndStreet', profile.address.cityAndStreet);
  setVal('p_building', profile.address.building);

  // contact
  setVal('p_email', profile.contact.email);
  setVal('p_mobile1', profile.contact.mobile1);
  setVal('p_mobile2', profile.contact.mobile2);
  setVal('p_mobile3', profile.contact.mobile3);
  setVal('p_phone1', profile.contact.phone1);
  setVal('p_phone2', profile.contact.phone2);
  setVal('p_phone3', profile.contact.phone3);

  // education
  setVal('p_schoolType', profile.education.schoolType);
  setVal('p_schoolName', profile.education.schoolName);
  setVal('p_schoolInitial', profile.education.schoolInitial || '');
  setVal('p_facultyName', profile.education.facultyName);
  setVal('p_departmentName', profile.education.departmentName);
  setVal('p_bunri', profile.education.bunri);
  setVal('p_graduationYear', profile.education.graduationYear);
  setVal('p_graduationMonth', profile.education.graduationMonth);
  setVal('p_graduationStatus', profile.education.graduationStatus);

  // i-webs custom education
  const iw = profile.education.iwebs || {};
  setVal('p_iwebs_schoolName', iw.schoolName || '');
  setVal('p_iwebs_schoolInitial', iw.schoolInitial || '');
  setVal('p_iwebs_facultyName', iw.facultyName || '');
  setVal('p_iwebs_departmentName', iw.departmentName || '');

  // SONAR custom education
  const sn = profile.education.sonar || {};
  setVal('p_sonar_schoolTypeCategory', sn.schoolTypeCategory || '1');
  setVal('p_sonar_schoolName', sn.schoolName || '');
  setVal('p_sonar_schoolInitial', sn.schoolInitial || '');
  setVal('p_sonar_facultyName', sn.facultyName || '');
  setVal('p_sonar_departmentName', sn.departmentName || '');
  setVal('p_sonar_keitoName', sn.keitoName || '');

  // undergrad (for graduate students)
  const ug = profile.education.undergrad || {};
  setVal('p_ug_schoolName', ug.schoolName || '');
  setVal('p_ug_schoolInitial', ug.schoolInitial || '');
  setVal('p_ug_facultyName', ug.facultyName || '');
  setVal('p_ug_departmentName', ug.departmentName || '');
  setVal('p_ug_entranceYear', ug.entranceYear || '');
  setVal('p_ug_entranceMonth', ug.entranceMonth || '');
  setVal('p_ug_graduationYear', ug.graduationYear || '');
  setVal('p_ug_graduationMonth', ug.graduationMonth || '');

  toggleUndergradVisibility(profile.education.schoolType);
}

function toggleUndergradVisibility(schoolType) {
  const ugFields = document.getElementById('undergradFields');
  if (schoolType === 'graduate' || schoolType === 'doctor') {
    ugFields.classList.remove('hidden');
  } else {
    ugFields.classList.add('hidden');
  }
}

/**
 * フォームからプロフィールオブジェクトを作成して保存
 */
async function handleSaveProfile() {
  const statusEl = document.getElementById('saveStatus');

  const profile = {
    personal: {
      lastName: getVal('p_lastName'),
      firstName: getVal('p_firstName'),
      lastNameKana: getVal('p_lastNameKana'),
      firstNameKana: getVal('p_firstNameKana'),
      gender: getVal('p_gender'),
      birthYear: getVal('p_birthYear'),
      birthMonth: getVal('p_birthMonth').padStart(2, '0').slice(-2),
      birthDay: getVal('p_birthDay').padStart(2, '0').slice(-2),
    },
    address: {
      postalCode1: getVal('p_postalCode1'),
      postalCode2: getVal('p_postalCode2'),
      prefecture: getVal('p_prefecture'),
      cityAndStreet: getVal('p_cityAndStreet'),
      building: getVal('p_building'),
    },
    contact: {
      email: getVal('p_email'),
      mobile1: getVal('p_mobile1'),
      mobile2: getVal('p_mobile2'),
      mobile3: getVal('p_mobile3'),
      phone1: getVal('p_phone1'),
      phone2: getVal('p_phone2'),
      phone3: getVal('p_phone3'),
    },
    education: {
      schoolType: getVal('p_schoolType'),
      schoolName: getVal('p_schoolName'),
      schoolInitial: getVal('p_schoolInitial'),
      facultyName: getVal('p_facultyName'),
      departmentName: getVal('p_departmentName'),
      bunri: getVal('p_bunri'),
      graduationYear: getVal('p_graduationYear'),
      graduationMonth: getVal('p_graduationMonth') ? getVal('p_graduationMonth').padStart(2, '0').slice(-2) : '',
      graduationStatus: getVal('p_graduationStatus'),
      iwebs: {
        schoolName: getVal('p_iwebs_schoolName'),
        schoolInitial: getVal('p_iwebs_schoolInitial'),
        facultyName: getVal('p_iwebs_facultyName'),
        departmentName: getVal('p_iwebs_departmentName'),
      },
      sonar: {
        schoolTypeCategory: getVal('p_sonar_schoolTypeCategory'),
        schoolName: getVal('p_sonar_schoolName'),
        schoolInitial: getVal('p_sonar_schoolInitial'),
        facultyName: getVal('p_sonar_facultyName'),
        departmentName: getVal('p_sonar_departmentName'),
        keitoName: getVal('p_sonar_keitoName'),
      },
      undergrad: {
        schoolName: getVal('p_ug_schoolName'),
        schoolInitial: getVal('p_ug_schoolInitial'),
        facultyName: getVal('p_ug_facultyName'),
        departmentName: getVal('p_ug_departmentName'),
        entranceYear: getVal('p_ug_entranceYear'),
        entranceMonth: getVal('p_ug_entranceMonth') ? getVal('p_ug_entranceMonth').padStart(2, '0').slice(-2) : '',
        graduationYear: getVal('p_ug_graduationYear'),
        graduationMonth: getVal('p_ug_graduationMonth') ? getVal('p_ug_graduationMonth').padStart(2, '0').slice(-2) : '',
      }
    }
  };

  try {
    await saveProfile(profile);
    statusEl.textContent = '✓ 保存しました';
    setTimeout(() => {
      statusEl.textContent = '';
    }, 2500);
  } catch (err) {
    console.error('Save failed:', err);
    statusEl.textContent = '保存に失敗しました';
    statusEl.style.color = '#ef4444';
  }
}

/**
 * 開いているアクティブタブのサイト種別を簡易判定
 */
async function detectCurrentSite() {
  const badge = document.getElementById('detectedSiteName');
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url) {
      badge.textContent = '不明なタブ';
      return;
    }
    const url = new URL(tab.url);
    if (url.hostname.includes('i-webs.jp')) {
      badge.textContent = 'i-webs (対応)';
      badge.style.background = '#def7ec';
      badge.style.color = '#057a55';
      badge.style.borderColor = '#bcf0da';
    } else if (url.hostname.includes('snar.jp')) {
      badge.textContent = 'SONAR ATS (対応)';
      badge.style.background = '#def7ec';
      badge.style.color = '#057a55';
      badge.style.borderColor = '#bcf0da';
    } else {
      badge.textContent = `${url.hostname.slice(0, 16)}...`;
      badge.style.background = '';
      badge.style.color = '';
      badge.style.borderColor = '';
    }
  } catch {
    badge.textContent = 'ブラウザ外';
  }
}

/**
 * 自動入力の実行要求
 */
async function handleAutofill() {
  const statusBox = document.getElementById('actionStatus');
  statusBox.className = 'status-box info';
  statusBox.textContent = 'プロファイルを読み込んで自動入力中...';

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id) {
      showStatus('アクティブなタブが見つかりません', 'error');
      return;
    }

    const profile = await getProfile();

    // コンテンツスクリプトへプロフィールとともに実行コマンド送信
    chrome.tabs.sendMessage(
      tab.id,
      { type: 'AUTOFILL_TRIGGER', profile },
      (response) => {
        if (chrome.runtime.lastError) {
          showStatus('このページでは自動入力を実行できません（拡張機能を再読込してください）', 'error');
          return;
        }
        if (response?.success) {
          showStatus(`${response.filledCount || 0}項目OK`, 'success');
        } else {
          showStatus(response?.message || '自動入力対象のフォームが見つかりませんでした', 'info');
        }
      }
    );
  } catch (err) {
    console.error(err);
    showStatus('エラーが発生しました', 'error');
  }
}

function showStatus(text, type = 'info') {
  const box = document.getElementById('actionStatus');
  box.className = `status-box ${type}`;
  box.textContent = text;
}

function getVal(id) {
  const el = document.getElementById(id);
  return el ? el.value.trim() : '';
}

function setVal(id, val) {
  const el = document.getElementById(id);
  if (el) el.value = val || '';
}
