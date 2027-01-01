/**
 * SONAR ATS (snar.jp) 採用マイページ用 自動入力アダプター
 */
import { BaseAdapter } from './baseAdapter.js';
import {
  getPrefectureCode,
  hiraToKana,
  normalizeKanaInitial,
  toHalfWidth
} from '../common/profileSchema.js';

export class SonarAdapter extends BaseAdapter {
  constructor() {
    super('SONAR ATS');
  }

  /**
   * SONAR ATS のページかどうか判定
   */
  matches(location, document) {
    if (location.hostname.includes('snar.jp')) return true;
    if (document.querySelector('#lkb_Apply, #lkb_Agree, #tbx_name1, #tbx_mail, #ddl_sotsuyY, #ddl_sotsuY, #lbx_GKType, #lbx_GK, #lbx_GKB, #lbx_GKK')) {
      return true;
    }
    return false;
  }

  /**
   * 自動入力を実行（現在の画面ステップを判別）
   */
  async fill(profile, document) {
    // 1. 詳細ページ (detail.aspx) での案内
    const applyBtn = document.querySelector('#lkb_Apply');
    if (applyBtn && !document.querySelector('#tbx_name1, #ddl_sotsuyY, #ddl_sotsuY, #lbx_GKType, #lbx_GK, #lbx_GKB, #lbx_GKK')) {
      applyBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
      this.highlightElement(applyBtn);
      return {
        success: false,
        filledCount: 0,
        message: '求人詳細画面です。「応募」ボタンを押して進んでください。'
      };
    }

    // 2. 規約画面 (apply.aspx 未同意時) での案内
    const agreeBtn = document.querySelector('#lkb_Agree');
    if (agreeBtn && !document.querySelector('#tbx_name1, #ddl_sotsuyY, #ddl_sotsuY, #lbx_GKType, #lbx_GK, #lbx_GKB, #lbx_GKK')) {
      agreeBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
      this.highlightElement(agreeBtn);
      return {
        success: false,
        filledCount: 0,
        message: '規約同意画面です。「同意する」を押して入力画面に進んでください。'
      };
    }

    // 3. Step 2-4: 学科・文理区分・系統区分選択画面
    if (document.querySelector('#lbx_GKK') || document.querySelector('#ddl_Bnr') || document.querySelector('#ddl_GKKType')) {
      return this.fillDeptAndKeitoStep(profile, document);
    }

    // 4. Step 2-3: 学部選択画面
    if (document.querySelector('#lbx_GKB')) {
      return this.fillFacultyStep(profile, document);
    }

    // 5. Step 2-2: 学校名選択画面
    if (document.querySelector('#lbx_GK')) {
      return this.fillSchoolNameStep(profile, document);
    }

    // 6. Step 2-1: 学校の種類・頭文字選択画面
    if (document.querySelector('#lbx_GKType') && document.querySelector('#lbx_Initial')) {
      return this.fillSchoolSearchStep(profile, document);
    }

    // 7. Step 1: プロフィール基本情報入力画面
    if (document.querySelector('#tbx_name1')) {
      return this.fillProfileStep(profile, document);
    }

    // 8. 単独ステップ等に卒業年月のみが存在する場合
    const gradFilledCount = this.fillGraduationDate(profile, document);
    if (gradFilledCount > 0) {
      return {
        success: true,
        filledCount: gradFilledCount,
        message: `卒業年月（${gradFilledCount}項目）を自動入力しました。「次へ」を押してください。`
      };
    }

    return {
      success: false,
      filledCount: 0,
      message: '入力対象のSONAR ATSフォーム項目が見つかりませんでした。'
    };
  }

  /**
   * Step 1: 基本プロフィール入力
   */
  async fillProfileStep(profile, document) {
    let filledCount = 0;

    // --- 氏名（漢字） ---
    if (profile.personal?.lastName) {
      if (this.setInputValue(document.querySelector('#tbx_name1'), profile.personal.lastName)) filledCount++;
    }
    if (profile.personal?.firstName) {
      if (this.setInputValue(document.querySelector('#tbx_name2'), profile.personal.firstName)) filledCount++;
    }

    // --- 氏名（カナ）: 全角カタカナ ---
    if (profile.personal?.lastNameKana) {
      const kana = hiraToKana(profile.personal.lastNameKana);
      if (this.setInputValue(document.querySelector('#tbx_kana1'), kana)) filledCount++;
    }
    if (profile.personal?.firstNameKana) {
      const kana = hiraToKana(profile.personal.firstNameKana);
      if (this.setInputValue(document.querySelector('#tbx_kana2'), kana)) filledCount++;
    }

    // --- メールアドレス (PC) ---
    if (profile.contact?.email) {
      if (this.setInputValue(document.querySelector('#tbx_mail'), profile.contact.email)) filledCount++;
      if (this.setInputValue(document.querySelector('#tbx_mail_R'), profile.contact.email)) filledCount++;
    }

    // --- 携帯メールアドレス（任意） ---
    if (profile.contact?.mobileEmail) {
      if (this.setInputValue(document.querySelector('#tbx_smail'), profile.contact.mobileEmail)) filledCount++;
      if (this.setInputValue(document.querySelector('#tbx_smail_R'), profile.contact.mobileEmail)) filledCount++;
    }

    // --- 性別 ---
    // #rbt_sex1 = 男性, #rbt_sex2 = 女性, #rbt_sex3 = その他
    if (profile.personal?.gender) {
      let sexRadioId = 'rbt_sex1';
      if (profile.personal.gender === 'female') sexRadioId = 'rbt_sex2';
      else if (profile.personal.gender === 'other') sexRadioId = 'rbt_sex3';

      const sexRadio = document.getElementById(sexRadioId);
      if (sexRadio) {
        if (this.setChecked(sexRadio, true)) filledCount++;
      }
    }

    // --- 生年月日 ---
    if (profile.personal?.birthYear) {
      if (this.setSelectValue(document.querySelector('#ddl_birthY'), profile.personal.birthYear)) filledCount++;
    }
    if (profile.personal?.birthMonth) {
      const m = parseInt(profile.personal.birthMonth, 10).toString();
      if (this.setSelectValue(document.querySelector('#ddl_birthM'), m)) filledCount++;
    }
    if (profile.personal?.birthDay) {
      const d = parseInt(profile.personal.birthDay, 10).toString();
      if (this.setSelectValue(document.querySelector('#ddl_birthD'), d)) filledCount++;
    }

    // --- 卒業年月 (ddl_sotsuyY / ddl_sotsuyM 等) ---
    filledCount += this.fillGraduationDate(profile, document);

    // --- 携帯電話番号 ---
    if (profile.contact?.mobile1) {
      if (this.setInputValue(document.querySelector('#tbx_keitai1'), profile.contact.mobile1)) filledCount++;
    }
    if (profile.contact?.mobile2) {
      if (this.setInputValue(document.querySelector('#tbx_keitai2'), profile.contact.mobile2)) filledCount++;
    }
    if (profile.contact?.mobile3) {
      if (this.setInputValue(document.querySelector('#tbx_keitai3'), profile.contact.mobile3)) filledCount++;
    }

    // --- 固定電話番号 ---
    if (profile.contact?.phone1) {
      if (this.setInputValue(document.querySelector('#tbx_tel11'), profile.contact.phone1)) filledCount++;
    }
    if (profile.contact?.phone2) {
      if (this.setInputValue(document.querySelector('#tbx_tel12'), profile.contact.phone2)) filledCount++;
    }
    if (profile.contact?.phone3) {
      if (this.setInputValue(document.querySelector('#tbx_tel13'), profile.contact.phone3)) filledCount++;
    }

    // --- 郵便番号 ---
    if (profile.address?.postalCode1) {
      if (this.setInputValue(document.querySelector('#tbx_zip1'), profile.address.postalCode1)) filledCount++;
    }
    if (profile.address?.postalCode2) {
      if (this.setInputValue(document.querySelector('#tbx_zip2'), profile.address.postalCode2)) filledCount++;
    }

    // --- 都道府県 (コード 1〜47 または 名称) ---
    let prefNum = '';
    if (profile.address?.prefecture) {
      const prefCode = getPrefectureCode(profile.address.prefecture);
      prefNum = prefCode ? parseInt(prefCode, 10).toString() : '';
      const kenSelect = document.querySelector('#ddl_ken');
      if (kenSelect) {
        if (this.setSelectValue(kenSelect, prefNum) || this.setSelectValue(kenSelect, profile.address.prefecture)) {
          filledCount++;
        }
      }
    }

    // --- 市区町村・番地 / 建物名 ---
    if (profile.address?.cityAndStreet) {
      if (this.setInputValue(document.querySelector('#tbx_addr1'), profile.address.cityAndStreet)) filledCount++;
    }
    if (profile.address?.building) {
      if (this.setInputValue(document.querySelector('#tbx_addr2'), profile.address.building)) filledCount++;
    }

    // --- 休暇中住所（同上チェックおよび予備入力） ---
    const kflgCheckbox = document.querySelector('#cbx_kflg');
    if (kflgCheckbox) {
      if (this.setChecked(kflgCheckbox, true)) filledCount++;
    }
    // 同上時のバリデーションエラー防止のため休暇中住所欄にも念のため設定
    if (profile.address?.postalCode1) this.setInputValue(document.querySelector('#tbx_kzip1'), profile.address.postalCode1);
    if (profile.address?.postalCode2) this.setInputValue(document.querySelector('#tbx_kzip2'), profile.address.postalCode2);
    if (prefNum) {
      const kkenSelect = document.querySelector('#ddl_kken');
      if (kkenSelect) this.setSelectValue(kkenSelect, prefNum);
    }
    if (profile.address?.cityAndStreet) this.setInputValue(document.querySelector('#tbx_kaddr1'), profile.address.cityAndStreet);
    if (profile.address?.building) this.setInputValue(document.querySelector('#tbx_kaddr2'), profile.address.building);

    return {
      success: filledCount > 0,
      filledCount,
      message: `SONAR ATS の基本プロフィール ${filledCount} 項目に自動入力しました。「次へ」を押してください。`
    };
  }

  /**
   * Step 2-1: 学校の種類・頭文字選択 (#lbx_GKType, #lbx_Initial)
   */
  async fillSchoolSearchStep(profile, document) {
    let filledCount = 0;
    const edu = profile.education || {};
    const sn = edu.sonar || {};

    // 1. 学校の種類 (lbx_GKType)
    // 1=国立大, 2=公立大, 3=私立大, 4=国立大学院, 5=公立大学院, 6=私立大学院, 10=高専, 11=専門
    let targetGkType = sn.schoolTypeCategory;
    if (!targetGkType) {
      if (edu.schoolType === 'graduate' || edu.schoolType === 'doctor') targetGkType = '4'; // デフォルト国立大学院
      else if (edu.schoolType === 'junior_college') targetGkType = '7';
      else if (edu.schoolType === 'vocational') targetGkType = '11';
      else targetGkType = '1'; // デフォルト国立大
    }

    const gkTypeSelect = document.querySelector('#lbx_GKType');
    if (gkTypeSelect && this.setSelectValue(gkTypeSelect, targetGkType)) {
      filledCount++;
    }

    // 2. 学校名の頭文字 (lbx_Initial)
    const initialRaw = sn.schoolInitial || edu.schoolInitial;
    const initialNormalized = normalizeKanaInitial(initialRaw);

    const initialSelect = document.querySelector('#lbx_Initial');
    if (initialSelect && initialNormalized) {
      if (this.setSelectValue(initialSelect, initialNormalized)) {
        filledCount++;
      } else {
        // オプションの部分一致
        for (let i = 0; i < initialSelect.options.length; i++) {
          if (initialSelect.options[i].value.includes(initialNormalized) || initialNormalized.includes(initialSelect.options[i].value)) {
            initialSelect.selectedIndex = i;
            initialSelect.dispatchEvent(new Event('change', { bubbles: true }));
            filledCount++;
            break;
          }
        }
      }
    }

    return {
      success: filledCount > 0,
      filledCount,
      message: `学校の種類・頭文字を選択しました。「次へ」を押してください。`
    };
  }

  /**
   * Step 2-2: 学校名選択 (#lbx_GK)
   */
  async fillSchoolNameStep(profile, document) {
    const edu = profile.education || {};
    const sn = edu.sonar || {};

    const targetSchool = sn.schoolName || edu.schoolName || '';
    if (!targetSchool) {
      return { success: false, filledCount: 0, message: 'プロフィールにSONAR用学校名が登録されていません。' };
    }

    const schoolSelect = document.querySelector('#lbx_GK');
    if (!schoolSelect) {
      return { success: false, filledCount: 0, message: '学校名選択リストが見つかりませんでした。' };
    }

    // 1. 完全一致
    let matched = false;
    for (let i = 0; i < schoolSelect.options.length; i++) {
      const optText = schoolSelect.options[i].text.trim();
      if (optText === targetSchool) {
        schoolSelect.selectedIndex = i;
        schoolSelect.dispatchEvent(new Event('change', { bubbles: true }));
        matched = true;
        break;
      }
    }

    // 2. 部分一致
    if (!matched) {
      for (let i = 0; i < schoolSelect.options.length; i++) {
        const optText = schoolSelect.options[i].text.trim();
        if (optText.includes(targetSchool) || targetSchool.includes(optText)) {
          schoolSelect.selectedIndex = i;
          schoolSelect.dispatchEvent(new Event('change', { bubbles: true }));
          matched = true;
          break;
        }
      }
    }

    if (matched) {
      return {
        success: true,
        filledCount: 1,
        message: `学校名「${targetSchool}」を選択しました。「次へ」を押してください。`
      };
    }

    return {
      success: false,
      filledCount: 0,
      message: `学校名一覧に「${targetSchool}」が見つかりませんでした。手動で選択してください。`
    };
  }

  /**
   * Step 2-3: 学部選択 (#lbx_GKB)
   */
  async fillFacultyStep(profile, document) {
    const edu = profile.education || {};
    const sn = edu.sonar || {};

    const targetFaculty = sn.facultyName || edu.facultyName || '';
    if (!targetFaculty) {
      return { success: false, filledCount: 0, message: 'プロフィールに学部名が登録されていません。' };
    }

    const facultySelect = document.querySelector('#lbx_GKB');
    if (!facultySelect) {
      return { success: false, filledCount: 0, message: '学部選択リストが見つかりませんでした。' };
    }

    const cleanKeyword = targetFaculty.replace(/(学部|研究科|教育部|学府)$/, '');
    let matched = false;

    // 1. 完全一致
    for (let i = 0; i < facultySelect.options.length; i++) {
      const optText = facultySelect.options[i].text.trim();
      if (optText === targetFaculty) {
        facultySelect.selectedIndex = i;
        facultySelect.dispatchEvent(new Event('change', { bubbles: true }));
        matched = true;
        break;
      }
    }

    // 2. 部分一致
    if (!matched) {
      for (let i = 0; i < facultySelect.options.length; i++) {
        const optText = facultySelect.options[i].text.trim();
        if (optText.includes(targetFaculty) || targetFaculty.includes(optText) || (cleanKeyword && optText.includes(cleanKeyword))) {
          facultySelect.selectedIndex = i;
          facultySelect.dispatchEvent(new Event('change', { bubbles: true }));
          matched = true;
          break;
        }
      }
    }

    if (matched) {
      return {
        success: true,
        filledCount: 1,
        message: `学部「${targetFaculty}」を選択しました。「次へ」を押してください。`
      };
    }

    return {
      success: false,
      filledCount: 0,
      message: `学部一覧に「${targetFaculty}」が見つかりませんでした。手動で選択してください。`
    };
  }

  /**
   * Step 2-4: 学科・文理区分・系統区分選択 (#lbx_GKK, #ddl_Bnr, #ddl_GKKType)
   */
  async fillDeptAndKeitoStep(profile, document) {
    let filledCount = 0;
    const edu = profile.education || {};
    const sn = edu.sonar || {};

    // 1. 学科 (lbx_GKK)
    const targetDept = sn.departmentName || edu.departmentName || '';
    const deptSelect = document.querySelector('#lbx_GKK');
    if (deptSelect && targetDept) {
      const cleanKeyword = targetDept.replace(/(学科|専攻|コース|専攻課程)$/, '');
      let matched = false;

      // 完全一致
      for (let i = 0; i < deptSelect.options.length; i++) {
        const optText = deptSelect.options[i].text.trim();
        if (optText === targetDept) {
          deptSelect.selectedIndex = i;
          deptSelect.dispatchEvent(new Event('change', { bubbles: true }));
          matched = true;
          filledCount++;
          break;
        }
      }
      // 部分一致
      if (!matched) {
        for (let i = 0; i < deptSelect.options.length; i++) {
          const optText = deptSelect.options[i].text.trim();
          if (optText.includes(targetDept) || targetDept.includes(optText) || (cleanKeyword && optText.includes(cleanKeyword))) {
            deptSelect.selectedIndex = i;
            deptSelect.dispatchEvent(new Event('change', { bubbles: true }));
            filledCount++;
            break;
          }
        }
      }
    }

    // 2. 文理区分 (ddl_Bnr: 1=文系, 2=理系, 3=その他)
    const bnrSelect = document.querySelector('#ddl_Bnr');
    if (bnrSelect) {
      const bunriVal = edu.bunri === 'ri' ? '2' : (edu.bunri === 'other' ? '3' : '1');
      if (this.setSelectValue(bnrSelect, bunriVal)) filledCount++;
    }

    // 3. 系統区分 (ddl_GKKType: 例 "工学/電気通信工学", "社会科学/商学・経済学", "教育/教員養成")
    const targetKeitoRaw = sn.keitoName || '';
    const keitoSelect = document.querySelector('#ddl_GKKType');
    if (keitoSelect && targetKeitoRaw) {
      const normalize = str => (str || '').replace(/[／]/g, '/').replace(/[\s　]/g, '').trim();
      const normalizedTarget = normalize(targetKeitoRaw);

      let matchedOptionIndex = -1;

      // 1. 完全一致 (正規化後)
      for (let i = 0; i < keitoSelect.options.length; i++) {
        const optNormalized = normalize(keitoSelect.options[i].text);
        if (optNormalized && optNormalized === normalizedTarget) {
          matchedOptionIndex = i;
          break;
        }
      }

      // 2. 部分一致 (一方が他方を含む)
      if (matchedOptionIndex === -1) {
        for (let i = 0; i < keitoSelect.options.length; i++) {
          const optNormalized = normalize(keitoSelect.options[i].text);
          if (optNormalized && (optNormalized.includes(normalizedTarget) || normalizedTarget.includes(optNormalized))) {
            matchedOptionIndex = i;
            break;
          }
        }
      }

      // 3. スラッシュ分割マッチング (例: "工学/電気通信" -> "工学" と "電気通信" を両方含むもの)
      if (matchedOptionIndex === -1 && normalizedTarget.includes('/')) {
        const parts = normalizedTarget.split('/').filter(Boolean);
        for (let i = 0; i < keitoSelect.options.length; i++) {
          const optNormalized = normalize(keitoSelect.options[i].text);
          if (parts.every(p => optNormalized.includes(p))) {
            matchedOptionIndex = i;
            break;
          }
        }
      }

      // 4. 末尾の専門キーワードでの部分一致 (例: "電気通信工学" で検索)
      if (matchedOptionIndex === -1) {
        const lastPart = normalizedTarget.split('/').pop();
        if (lastPart && lastPart.length >= 2) {
          for (let i = 0; i < keitoSelect.options.length; i++) {
            const optNormalized = normalize(keitoSelect.options[i].text);
            if (optNormalized.includes(lastPart)) {
              matchedOptionIndex = i;
              break;
            }
          }
        }
      }

      if (matchedOptionIndex !== -1) {
        keitoSelect.selectedIndex = matchedOptionIndex;
        keitoSelect.value = keitoSelect.options[matchedOptionIndex].value;
        keitoSelect.dispatchEvent(new Event('input', { bubbles: true }));
        keitoSelect.dispatchEvent(new Event('change', { bubbles: true }));
        filledCount++;
      }
    }

    // 4. 卒業年月が同画面にある場合にも対応
    filledCount += this.fillGraduationDate(profile, document);

    return {
      success: filledCount > 0,
      filledCount,
      message: `学科・文理区分・系統区分（${filledCount}項目）を選択しました。「次へ」または「登録」を押してください。`
    };
  }

  /**
   * 数値オプション（年・月）をゼロ埋め有無・単位表記の揺れを吸収して安全に選択
   * @param {HTMLSelectElement|null} selectEl
   * @param {number} num
   * @param {string} suffix 例: '年' | '月'
   * @returns {boolean}
   */
  selectNumericOption(selectEl, num, suffix = '') {
    if (!selectEl || !Number.isFinite(num)) return false;

    const unpadded = String(num);
    const padded = suffix === '月' ? unpadded.padStart(2, '0') : unpadded;
    const options = Array.from(selectEl.options);

    const pick = (index) => {
      if (index < 0) return false;
      selectEl.selectedIndex = index;
      selectEl.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
      selectEl.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
      selectEl.dispatchEvent(new Event('blur', { bubbles: true, cancelable: true }));
      this.highlightElement(selectEl);
      return true;
    };

    // 1. value 完全一致（ゼロなし / ゼロ埋め両方）
    let idx = options.findIndex(o => o.value === unpadded || o.value === padded);
    if (idx !== -1) return pick(idx);

    // 2. 表示テキスト完全一致（例: "2027", "2027年", "3", "03", "3月", "03月"）
    const exactTexts = new Set([unpadded, padded]);
    if (suffix) {
      exactTexts.add(`${unpadded}${suffix}`);
      exactTexts.add(`${padded}${suffix}`);
    }
    idx = options.findIndex(o => {
      const normalized = toHalfWidth(o.text || '').replace(/\s+/g, '');
      return normalized !== '' && exactTexts.has(normalized);
    });
    if (idx !== -1) return pick(idx);

    // 3. 先頭数値一致（例: "2027年(令和9年)" や "3 月" 等。1 と 10 の誤マッチを防止）
    const leadingNumRegex = new RegExp(`^0*${unpadded}(?:\\D|$)`);
    idx = options.findIndex(o => {
      const normalized = toHalfWidth(o.text || '').trim();
      return normalized !== '' && leadingNumRegex.test(normalized);
    });
    return pick(idx);
  }

  /**
   * 卒業年月（ddl_sotsuyY / ddl_sotsuyM 等）の自動入力
   * @param {Object} profile
   * @param {Document} document
   * @returns {number} 入力成功件数
   */
  fillGraduationDate(profile, document) {
    const edu = profile.education || {};
    const yearRaw = edu.graduationYear ? toHalfWidth(String(edu.graduationYear)).trim() : '';
    const monthRaw = edu.graduationMonth ? toHalfWidth(String(edu.graduationMonth)).trim() : '';

    const yearNum = yearRaw ? parseInt(yearRaw, 10) : NaN;
    const monthNum = monthRaw ? parseInt(monthRaw, 10) : NaN;
    const hasYear = Number.isFinite(yearNum) && yearNum >= 1900 && yearNum <= 2100;
    const hasMonth = Number.isFinite(monthNum) && monthNum >= 1 && monthNum <= 12;

    if (!hasYear && !hasMonth) return 0;

    let filledCount = 0;

    // 1. SONAR ATS 標準の卒業年月セレクト（ddl_sotsuyY / ddl_sotsuyM、およびプレフィックス付き・表記揺れ）
    const yearSelect = document.querySelector(
      '#ddl_sotsuyY, #ddl_sotsuY, select[id$="_ddl_sotsuyY"], select[id$="_ddl_sotsuY"], select[name$="ddl_sotsuyY"], select[name$="ddl_sotsuY"], select[id*="sotsu" i][id$="Y" i]'
    );
    const monthSelect = document.querySelector(
      '#ddl_sotsuyM, #ddl_sotsuM, select[id$="_ddl_sotsuyM"], select[id$="_ddl_sotsuM"], select[name$="ddl_sotsuyM"], select[name$="ddl_sotsuM"], select[id*="sotsu" i][id$="M" i]'
    );

    if (yearSelect && hasYear) {
      if (this.selectNumericOption(yearSelect, yearNum, '年')) filledCount++;
    }
    if (monthSelect && hasMonth) {
      if (this.selectNumericOption(monthSelect, monthNum, '月')) filledCount++;
    }

    if (yearSelect || monthSelect) {
      return filledCount;
    }

    // 2. テキスト入力形式のフォールバック（tbx_sotsuyY / tbx_sotsuyM 等）
    const yearInput = document.querySelector(
      '#tbx_sotsuyY, #tbx_sotsuY, input[id$="_tbx_sotsuyY"], input[id$="_tbx_sotsuY"], input[id*="sotsu" i][id$="Y" i]'
    );
    const monthInput = document.querySelector(
      '#tbx_sotsuyM, #tbx_sotsuM, input[id$="_tbx_sotsuyM"], input[id$="_tbx_sotsuM"], input[id*="sotsu" i][id$="M" i]'
    );

    if (yearInput && hasYear) {
      if (this.setInputValue(yearInput, String(yearNum))) filledCount++;
    }
    if (monthInput && hasMonth) {
      if (this.setInputValue(monthInput, String(monthNum))) filledCount++;
    }

    if (yearInput || monthInput) {
      return filledCount;
    }

    // 3. テーブル行ラベル（「卒業年月」「卒業予定年月」等）からのフォールバック探索
    const rows = Array.from(document.querySelectorAll('tr'));
    for (const tr of rows) {
      // ネストされた外側テーブルの誤検知を防ぐため直接の子セルのみ対象
      const cells = Array.from(tr.children).filter(el => el.tagName === 'TD' || el.tagName === 'TH');
      if (cells.length < 2) continue;
      const labelCell = cells[0];
      const valueCell = cells[1];
      if (valueCell.querySelector('table')) continue;

      const labelText = (labelCell.innerText || labelCell.textContent || '').replace(/\s+/g, '');
      if (!labelText.includes('卒業')) continue;
      if (/高校|中学|出身/.test(labelText)) continue;

      const selects = Array.from(valueCell.querySelectorAll('select'));
      if (selects.length >= 2) {
        const ySel = selects.find(s => Array.from(s.options).some(o => /\b(19|20)\d{2}\b/.test(toHalfWidth(o.value + ' ' + o.text))));
        const mSel = selects.find(s => s !== ySel && Array.from(s.options).some(o => /^(0?[1-9]|1[0-2])月?$/.test(toHalfWidth(o.text || o.value).trim())));
        if (ySel && hasYear && this.selectNumericOption(ySel, yearNum, '年')) filledCount++;
        if (mSel && hasMonth && this.selectNumericOption(mSel, monthNum, '月')) filledCount++;
        if (filledCount > 0) return filledCount;
      } else if (selects.length === 1 && hasYear && hasMonth) {
        const ymSel = selects[0];
        const y = String(yearNum);
        const mUnpadded = String(monthNum);
        const mPadded = mUnpadded.padStart(2, '0');
        const ymPatterns = [
          `${y}${mPadded}`,
          `${y}/${mPadded}`,
          `${y}/${mUnpadded}`,
          `${y}-${mPadded}`,
          `${y}-${mUnpadded}`,
          `${y}年${mPadded}月`,
          `${y}年${mUnpadded}月`
        ];
        const idx = Array.from(ymSel.options).findIndex(o => {
          const val = toHalfWidth(o.value || '').replace(/\s+/g, '');
          const txt = toHalfWidth(o.text || '').replace(/\s+/g, '');
          return ymPatterns.includes(val) || ymPatterns.includes(txt);
        });
        if (idx !== -1) {
          ymSel.selectedIndex = idx;
          ymSel.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
          ymSel.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
          ymSel.dispatchEvent(new Event('blur', { bubbles: true, cancelable: true }));
          this.highlightElement(ymSel);
          return 1;
        }
      }
    }

    return filledCount;
  }
}
