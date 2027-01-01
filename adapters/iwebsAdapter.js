/**
 * i-webs 採用マイページ用 自動入力アダプター
 */
import { BaseAdapter } from './baseAdapter.js';
import {
  getPrefectureCode,
  splitEmail,
  toFullWidth,
  toHalfWidth,
  hiraToKana,
  normalizeKanaInitial
} from '../common/profileSchema.js';

export class IwebsAdapter extends BaseAdapter {
  constructor() {
    super('i-webs');
  }

  /**
   * i-webs のページかどうか判定
   */
  matches(location, document) {
    if (location.hostname.includes('i-webs.jp')) return true;
    if (location.hostname.includes('saiyo.jp')) return true;
    if (document.querySelector('form[name="formEntry"], form[name="formLogin"], #first_access, input[name="org_action"]')) {
      return true;
    }
    return false;
  }

  /**
   * 現在の画面ステップを判別して自動入力を実行
   */
  async fill(profile, document) {
    const orgAction = document.querySelector('input[name="org_action"]')?.value || '';
    const bodyText = document.body.innerText || '';

    // Step 2-1: 学校検索条件画面 (通常 または 大学院出身校検索)
    if (orgAction === 'school-search' || orgAction === 'grad-school-search' || document.querySelector('input[name="gon"]')) {
      const isUndergrad = orgAction === 'grad-school-search' || bodyText.includes('出身大学') || bodyText.includes('出身学校');
      return this.fillSchoolSearchStep(profile, document, isUndergrad);
    }

    // Step 2-2: 学校名選択画面 (大学一覧)
    if (document.querySelector('input[name="daicd"]')) {
      return this.fillSchoolListStep(profile, document);
    }

    // Step 2-3: 学部/研究科選択画面
    if (document.querySelector('input[name="gkbcd"]')) {
      return this.fillFacultyStep(profile, document);
    }

    // Step 2-4 / 2-5: 学科・文理 または 出身大学入学卒業年月選択画面
    if (document.querySelector('input[name="gkkcd"]') || document.querySelector('input[name="s_brkbn"]') || document.querySelector('select[name="sgnyear"]')) {
      return this.fillDeptAndBunriStep(profile, document);
    }

    // Step 1: 個人情報入力画面
    if (document.querySelector('input[name="kname1"]')) {
      return this.fillPersonalInfoStep(profile, document);
    }

    // トップ画面 / 会員規約画面の案内
    const firstAccess = document.querySelector('#first_access');
    if (firstAccess) {
      firstAccess.scrollIntoView({ behavior: 'smooth', block: 'center' });
      this.highlightElement(firstAccess);
      return {
        success: false,
        filledCount: 0,
        message: 'トップ画面です。「新規登録」ボタンを押して登録画面に進んでください。'
      };
    }

    const agreeBtn = Array.from(document.querySelectorAll('a')).find(a => a.innerText.includes('同意する'));
    if (agreeBtn) {
      agreeBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
      this.highlightElement(agreeBtn);
      return {
        success: false,
        filledCount: 0,
        message: '会員規約画面です。「同意する」を押して入力画面に進んでください。'
      };
    }

    return {
      success: false,
      filledCount: 0,
      message: '入力対象のi-websフォーム項目が見つかりませんでした。'
    };
  }

  /**
   * Step 1: 基本個人情報入力
   */
  async fillPersonalInfoStep(profile, document) {
    let filledCount = 0;

    // 1. 氏名（漢字）: 全角
    if (profile.personal?.lastName) {
      if (this.setInputValue(document.querySelector('input[name="kname1"]'), toFullWidth(profile.personal.lastName))) filledCount++;
    }
    if (profile.personal?.firstName) {
      if (this.setInputValue(document.querySelector('input[name="kname2"]'), toFullWidth(profile.personal.firstName))) filledCount++;
    }

    // 2. 氏名（カナ）: 全角カタカナ
    if (profile.personal?.lastNameKana) {
      const kana = toFullWidth(hiraToKana(profile.personal.lastNameKana));
      if (this.setInputValue(document.querySelector('input[name="yname1"]'), kana)) filledCount++;
    }
    if (profile.personal?.firstNameKana) {
      const kana = toFullWidth(hiraToKana(profile.personal.firstNameKana));
      if (this.setInputValue(document.querySelector('input[name="yname2"]'), kana)) filledCount++;
    }

    // 3. 生年月日
    if (profile.personal?.birthYear) {
      if (this.setSelectValue(document.querySelector('select[name="ybirth"]'), profile.personal.birthYear)) filledCount++;
    }
    if (profile.personal?.birthMonth) {
      const month = String(profile.personal.birthMonth).padStart(2, '0');
      if (this.setSelectValue(document.querySelector('select[name="mbirth"]'), month)) filledCount++;
    }
    if (profile.personal?.birthDay) {
      const day = String(profile.personal.birthDay).padStart(2, '0');
      if (this.setSelectValue(document.querySelector('select[name="dbirth"]'), day)) filledCount++;
    }

    // 4. 現住所 郵便番号 (半角)
    if (profile.address?.postalCode1) {
      if (this.setInputValue(document.querySelector('input[name="gyubin1"]'), toHalfWidth(profile.address.postalCode1))) filledCount++;
    }
    if (profile.address?.postalCode2) {
      if (this.setInputValue(document.querySelector('input[name="gyubin2"]'), toHalfWidth(profile.address.postalCode2))) filledCount++;
    }

    // 5. 現住所 都道府県 (JISコード "01"〜"47")
    if (profile.address?.prefecture) {
      const prefCode = getPrefectureCode(profile.address.prefecture);
      const prefSelect = document.querySelector('select[name="gken"]');
      if (prefSelect) {
        if (this.setSelectValue(prefSelect, prefCode) || this.setSelectValue(prefSelect, profile.address.prefecture)) {
          filledCount++;
        }
      }
    }

    // 6. 現住所 市区町村・番地 / マンション名（全角指定）
    if (profile.address?.cityAndStreet) {
      if (this.setInputValue(document.querySelector('input[name="gadrs1"]'), toFullWidth(profile.address.cityAndStreet))) filledCount++;
    }
    if (profile.address?.building) {
      if (this.setInputValue(document.querySelector('input[name="gadrs2"]'), toFullWidth(profile.address.building))) filledCount++;
    }

    // 7. 固定電話番号 (半角)
    if (profile.contact?.phone1) {
      if (this.setInputValue(document.querySelector('input[name="gtel1"]'), toHalfWidth(profile.contact.phone1))) filledCount++;
    }
    if (profile.contact?.phone2) {
      if (this.setInputValue(document.querySelector('input[name="gtel2"]'), toHalfWidth(profile.contact.phone2))) filledCount++;
    }
    if (profile.contact?.phone3) {
      if (this.setInputValue(document.querySelector('input[name="gtel3"]'), toHalfWidth(profile.contact.phone3))) filledCount++;
    }

    // 8. 携帯電話番号 (半角)
    if (profile.contact?.mobile1) {
      if (this.setInputValue(document.querySelector('input[name="kttel1"]'), toHalfWidth(profile.contact.mobile1))) filledCount++;
    }
    if (profile.contact?.mobile2) {
      if (this.setInputValue(document.querySelector('input[name="kttel2"]'), toHalfWidth(profile.contact.mobile2))) filledCount++;
    }
    if (profile.contact?.mobile3) {
      if (this.setInputValue(document.querySelector('input[name="kttel3"]'), toHalfWidth(profile.contact.mobile3))) filledCount++;
    }

    // 9. 休暇中住所（現住所と同じにするチェック）
    const adchCheckbox = document.querySelector('input[name="adch"]');
    if (adchCheckbox) {
      if (this.setChecked(adchCheckbox, true)) filledCount++;
    }

    // 10. 学歴・卒業予定年月
    if (profile.education?.graduationYear) {
      if (this.setSelectValue(document.querySelector('select[name="syear"]'), profile.education.graduationYear)) filledCount++;
    }
    if (profile.education?.graduationMonth) {
      const gradMonth = String(profile.education.graduationMonth).padStart(2, '0');
      if (this.setSelectValue(document.querySelector('select[name="smonth"]'), gradMonth)) filledCount++;
    }
    if (profile.education?.graduationStatus) {
      const shikbnVal = profile.education.graduationStatus === 'expected' ? '0' : '1';
      if (this.setSelectValue(document.querySelector('select[name="shikbn"]'), shikbnVal)) filledCount++;
    }

    // 11. E-mailアドレス
    if (profile.contact?.email) {
      const { account, domain } = splitEmail(profile.contact.email);
      if (this.setInputValue(document.querySelector('input[name="account1"]'), account)) filledCount++;
      if (this.setInputValue(document.querySelector('input[name="domain1"]'), domain)) filledCount++;
      if (this.setInputValue(document.querySelector('input[name="account2"]'), account)) filledCount++;
      if (this.setInputValue(document.querySelector('input[name="domain2"]'), domain)) filledCount++;
    }

    return {
      success: filledCount > 0,
      filledCount,
      message: `基本情報 ${filledCount} 項目に自動入力しました。「次へ」を押して学校選択に進んでください。`
    };
  }

  /**
   * Step 2-1: 学校検索条件 (学校区分, 頭文字, 所在地チェック外し)
   */
  async fillSchoolSearchStep(profile, document, isUndergradSearch = false) {
    let filledCount = 0;
    const edu = profile.education || {};
    const ug = edu.undergrad || {};
    const iw = edu.iwebs || {};

    // 1. 学校区分 (gkbn)
    // 大学=3, 大学院修士=2, 大学院博士=1, 短大=4, 高専=7, 専門=8, 高校=9
    let targetGkbn = '3';
    if (isUndergradSearch) {
      targetGkbn = '3'; // 出身大学検索時は大学(3)
    } else {
      if (edu.schoolType === 'graduate') targetGkbn = '2';
      else if (edu.schoolType === 'doctor') targetGkbn = '1';
      else if (edu.schoolType === 'junior_college') targetGkbn = '4';
      else if (edu.schoolType === 'vocational') targetGkbn = '8';
      else targetGkbn = '3';
    }

    const gkbnRadio = document.querySelector(`input[name="gkbn"][value="${targetGkbn}"]`);
    if (gkbnRadio) {
      if (this.setChecked(gkbnRadio, true)) filledCount++;
    }

    // 2. 学校名頭文字 (gon)
    const initialRaw = isUndergradSearch
      ? (ug.schoolInitial || edu.schoolInitial)
      : (iw.schoolInitial || edu.schoolInitial);
    const initialNormalized = normalizeKanaInitial(initialRaw);

    if (initialNormalized) {
      let gonRadio = document.querySelector(`input[name="gon"][value="${initialNormalized}"]`);
      if (!gonRadio) {
        const allGon = Array.from(document.querySelectorAll('input[name="gon"]'));
        gonRadio = allGon.find(r => r.value.includes(initialNormalized) || initialNormalized.includes(r.value));
      }
      if (gonRadio) {
        if (this.setChecked(gonRadio, true)) filledCount++;
      }
    }

    // 3. 所在地検索チェックボックス (dken_search) を外す
    const dkenSearch = document.querySelector('input[name="dken_search"]');
    if (dkenSearch) {
      if (dkenSearch.checked) {
        this.setChecked(dkenSearch, false);
      }
      filledCount++;
    }

    return {
      success: filledCount > 0,
      filledCount,
      message: `学校検索条件を設定しました。「次へ」を押してください。`
    };
  }

  /**
   * Step 2-2: 学校一覧選択 (daicd)
   */
  async fillSchoolListStep(profile, document) {
    const bodyText = document.body.innerText || '';
    const isUndergrad = bodyText.includes('出身大学') || bodyText.includes('出身学校');
    const iw = profile.education?.iwebs || {};

    let targetSchool = isUndergrad
      ? (profile.education?.undergrad?.schoolName || iw.schoolName || profile.education?.schoolName || '')
      : (iw.schoolName || profile.education?.schoolName || '');

    if (!targetSchool) {
      return { success: false, filledCount: 0, message: 'プロフィールに大学名が登録されていません。' };
    }

    // i-websでは大学院生の場合も大学名「〇〇大学」として一覧に表示されるため、末尾の「大学院」を除去して検索
    let normalizedTarget = targetSchool.replace(/大学院.*$/, '').replace(/（大学院.*$/, '').trim();
    if (!normalizedTarget.endsWith('大学') && !normalizedTarget.endsWith('校') && !normalizedTarget.endsWith('大')) {
      normalizedTarget += '大学';
    }

    const radios = Array.from(document.querySelectorAll('input[name="daicd"]'));
    let matchedRadio = null;

    // 1. LI / 直近テキストでの完全一致を最優先探索
    for (const r of radios) {
      const li = r.closest('li') || r.parentElement;
      const labelText = (li ? li.innerText : r.nextSibling?.textContent || '').trim();

      if (labelText === normalizedTarget || labelText === targetSchool) {
        matchedRadio = r;
        break;
      }
    }

    // 2. 完全一致がなければ前方一致・部分一致（専門職や短期大学を排除）
    if (!matchedRadio) {
      for (const r of radios) {
        const li = r.closest('li') || r.parentElement;
        const labelText = (li ? li.innerText : r.nextSibling?.textContent || '').trim();
        if (labelText.includes(normalizedTarget) && !labelText.includes('専門職') && !labelText.includes('短期')) {
          matchedRadio = r;
          break;
        }
      }
    }

    if (matchedRadio) {
      this.setChecked(matchedRadio, true);
      matchedRadio.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return {
        success: true,
        filledCount: 1,
        message: `学校名「${targetSchool}」を選択しました。「次へ」を押してください。`
      };
    }

    return {
      success: false,
      filledCount: 0,
      message: `一覧内に「${targetSchool}」が見つかりませんでした。手動で選択してください。`
    };
  }

  /**
   * Step 2-3: 学部/研究科選択 (gkbcd)
   */
  async fillFacultyStep(profile, document) {
    const radios = Array.from(document.querySelectorAll('input[name="gkbcd"]'));
    if (radios.length === 0) {
      return { success: false, filledCount: 0, message: '学部選択肢が見つかりませんでした。' };
    }

    // 選択肢群に「研究科」「教育部」「学府」が含まれるか判定
    // 含まれる場合は「大学院の研究科選択」、含まれず「学部」の場合は「学部選択（出身大学または学部生）」
    const allLabels = radios.map(r => {
      const li = r.closest('li') || r.parentElement;
      return (li ? li.innerText : r.nextSibling?.textContent || '').trim();
    });

    const isGradResearchFaculty = allLabels.some(lbl => lbl.includes('研究科') || lbl.includes('学府') || lbl.includes('教育部'));
    const iw = profile.education?.iwebs || {};

    let targetFaculty = '';
    let isUndergrad = false;

    if (isGradResearchFaculty) {
      // 大学院の研究科選択
      targetFaculty = iw.facultyName || profile.education?.facultyName || '';
    } else {
      // 学部選択 (大学院生の出身大学学部 または 学部生の学部)
      const isGradStudent = profile.education?.schoolType === 'graduate' || profile.education?.schoolType === 'doctor';
      if (isGradStudent && profile.education?.undergrad?.facultyName) {
        targetFaculty = profile.education.undergrad.facultyName;
        isUndergrad = true;
      } else {
        targetFaculty = iw.facultyName || profile.education?.facultyName || '';
      }
    }

    if (!targetFaculty) {
      return { success: false, filledCount: 0, message: 'プロフィールに学部・研究科名が登録されていません。' };
    }

    // キーワード抽出（例: "経済学研究科" -> "経済", "経済学部" -> "経済"）
    const cleanKeyword = targetFaculty.replace(/(研究科|教育部|学府|学部)$/, '');

    let matchedRadio = null;

    // 1. 完全一致
    for (const r of radios) {
      const li = r.closest('li') || r.parentElement;
      const labelText = (li ? li.innerText : r.nextSibling?.textContent || '').trim();
      if (labelText === targetFaculty) {
        matchedRadio = r;
        break;
      }
    }

    // 2. 部分一致 (キーワードを含むもの)
    if (!matchedRadio) {
      for (const r of radios) {
        const li = r.closest('li') || r.parentElement;
        const labelText = (li ? li.innerText : r.nextSibling?.textContent || '').trim();
        if (labelText.includes(targetFaculty) || targetFaculty.includes(labelText) || (cleanKeyword && labelText.includes(cleanKeyword))) {
          matchedRadio = r;
          break;
        }
      }
    }

    if (matchedRadio) {
      this.setChecked(matchedRadio, true);
      matchedRadio.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return {
        success: true,
        filledCount: 1,
        message: `${isUndergrad ? '出身学部' : (isGradResearchFaculty ? '研究科' : '学部')}「${targetFaculty}」を選択しました。「次へ」を押してください。`
      };
    }

    return {
      success: false,
      filledCount: 0,
      message: `一覧内に「${targetFaculty}」が見つかりませんでした。手動で選択してください。`
    };
  }

  /**
   * Step 2-4 / 2-5: 学科選択 (gkkcd), 申告文理区分 (s_brkbn), 出身大学入学・卒業年月
   */
  async fillDeptAndBunriStep(profile, document) {
    let filledCount = 0;
    const orgAction = document.querySelector('input[name="org_action"]')?.value || '';
    const isGradDeptSelect = orgAction === 'grad-dept-select' || !!document.querySelector('select[name="sgnyear"]');
    const iw = profile.education?.iwebs || {};

    const targetDept = isGradDeptSelect
      ? (profile.education?.undergrad?.departmentName || iw.departmentName || profile.education?.departmentName || '')
      : (iw.departmentName || profile.education?.departmentName || '');

    // 1. 学科 (gkkcd)
    if (targetDept) {
      const cleanKeyword = targetDept.replace(/(学科|専攻)$/, '');
      const radios = Array.from(document.querySelectorAll('input[name="gkkcd"]'));
      let matched = null;

      // 完全一致
      for (const r of radios) {
        const li = r.closest('li') || r.parentElement;
        const label = (li ? li.innerText : r.nextSibling?.textContent || '').trim();
        if (label === targetDept) {
          matched = r;
          break;
        }
      }
      // 部分一致
      if (!matched) {
        for (const r of radios) {
          const li = r.closest('li') || r.parentElement;
          const label = (li ? li.innerText : r.nextSibling?.textContent || '').trim();
          if (label.includes(targetDept) || targetDept.includes(label) || (cleanKeyword && label.includes(cleanKeyword))) {
            matched = r;
            break;
          }
        }
      }

      if (matched) {
        if (this.setChecked(matched, true)) filledCount++;
      }
    }

    // 2. 申告文理区分 (s_brkbn: 1=文系, 2=理系) (通常の dept-select の場合)
    const bunriRadio = document.querySelector(`input[name="s_brkbn"]`);
    if (bunriRadio) {
      const bunriVal = profile.education?.bunri === 'ri' ? '2' : '1';
      const targetBunri = document.querySelector(`input[name="s_brkbn"][value="${bunriVal}"]`);
      if (targetBunri && this.setChecked(targetBunri, true)) filledCount++;
    }

    // 3. 出身大学 入学年月・卒業年月 (grad-dept-select の場合)
    if (isGradDeptSelect) {
      const ug = profile.education?.undergrad || {};

      // 入学年 (sgnyear)
      if (ug.entranceYear) {
        if (this.setSelectValue(document.querySelector('select[name="sgnyear"]'), ug.entranceYear)) filledCount++;
      }
      // 入学月 (sgnmonth)
      if (ug.entranceMonth) {
        const month = String(ug.entranceMonth).padStart(2, '0');
        if (this.setSelectValue(document.querySelector('select[name="sgnmonth"]'), month)) filledCount++;
      }
      // 卒業年 (sgsyear)
      if (ug.graduationYear) {
        if (this.setSelectValue(document.querySelector('select[name="sgsyear"]'), ug.graduationYear)) filledCount++;
      }
      // 卒業月 (sgsmonth)
      if (ug.graduationMonth) {
        const month = String(ug.graduationMonth).padStart(2, '0');
        if (this.setSelectValue(document.querySelector('select[name="sgsmonth"]'), month)) filledCount++;
      }
    }

    return {
      success: filledCount > 0,
      filledCount,
      message: isGradDeptSelect
        ? `出身大学の学科・入学卒業年月を入力しました。「次へ」を押してください。`
        : `学科・申告文理区分を選択しました。「次へ」を押してください。`
    };
  }
}
