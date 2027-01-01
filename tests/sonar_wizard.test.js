import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  const testProfile = {
    personal: {
      lastName: '山田',
      firstName: '太郎',
      lastNameKana: 'ヤマダ',
      firstNameKana: 'タロウ',
      gender: 'male',
      birthYear: '2004',
      birthMonth: '04',
      birthDay: '15'
    },
    address: {
      postalCode1: '100',
      postalCode2: '0001',
      prefecture: '東京都',
      cityAndStreet: '千代田区千代田1-1',
      building: '千代田ビル201'
    },
    contact: {
      email: 'yamada.taro@example.com',
      mobile1: '090',
      mobile2: '9876',
      mobile3: '5432'
    },
    education: {
      schoolType: 'university',
      bunri: 'bun',
      // i-webs用（北海道教育大学）
      iwebs: {
        schoolName: '北海道教育大学',
        schoolInitial: 'ホ',
        facultyName: '教育学部',
        departmentName: '学校教育専攻'
      },
      // SONAR ATS用（国立大学 東京大学 または 大学院設定）
      sonar: {
        schoolTypeCategory: '1', // 国立大学
        schoolName: '東京大学',
        schoolInitial: 'ト',
        facultyName: '工学部',
        departmentName: '電子情報工学科',
        keitoName: '工学/電気通信工学'
      }
    }
  };

  console.log('=== Step 1: Navigating to DAISO Job detail ===');
  await page.goto('https://daiso.snar.jp/jobboard/detail.aspx?id=f8NN0lMo5dvIoY2Ue3rD3Q');
  await page.click('#lkb_Apply');
  await page.waitForTimeout(2000);
  await page.click('#lkb_Agree');
  await page.waitForTimeout(2000);

  // Execute fill on Step 1 (Profile)
  console.log('=== Step 1: Filling Profile Info ===');
  await executeSonarFillInBrowser(page, testProfile);
  await page.click('#lkb_Next_Prf');
  await page.waitForTimeout(2000);

  // Questionnaire step (DAISO original questions)
  console.log('=== DAISO Questionnaire (Answer Q1: ない) ===');
  await page.evaluate(() => {
    const ddl = document.getElementById('ddl_4');
    if (ddl) {
      for (let i = 0; i < ddl.options.length; i++) {
        if (ddl.options[i].text.includes('ない')) {
          ddl.selectedIndex = i;
          ddl.dispatchEvent(new Event('change', { bubbles: true }));
          break;
        }
      }
    }
  });
  const buttonsOnQ = await page.$$('a');
  for (const b of buttonsOnQ) {
    const text = await b.innerText();
    if (text.includes('次') && text.includes('へ')) {
      await b.click();
      break;
    }
  }
  await page.waitForTimeout(3000);

  // Step 2-1: School Search Options
  console.log('=== Step 2-1: School Search Options (GKType & Initial) ===');
  const res21 = await executeSonarFillInBrowser(page, testProfile);
  console.log('Step 2-1 result:', res21);
  const gkTypeVal = await page.$eval('#lbx_GKType', el => el.value);
  const initialVal = await page.$eval('#lbx_Initial', el => el.value);
  console.log(`GKType: ${gkTypeVal}, Initial: ${initialVal}`);
  if (gkTypeVal !== '1' || initialVal !== 'トド') {
    throw new Error(`Step 2-1 verification failed: GKType=${gkTypeVal}, Initial=${initialVal}`);
  }
  await page.click('#lkb_Next_GK');
  await page.waitForTimeout(3000);

  // Step 2-2: School Name Selection
  console.log('=== Step 2-2: School Name Selection ===');
  const res22 = await executeSonarFillInBrowser(page, testProfile);
  console.log('Step 2-2 result:', res22);
  const selectedSchoolText = await page.$eval('#lbx_GK', el => el.options[el.selectedIndex]?.text);
  console.log('Selected School:', selectedSchoolText);
  if (selectedSchoolText !== '東京大学') {
    throw new Error('Step 2-2 verification failed: ' + selectedSchoolText);
  }
  await page.click('#lkb_Next_GK');
  await page.waitForTimeout(3000);

  // Step 2-3: Faculty Selection
  console.log('=== Step 2-3: Faculty Selection ===');
  const res23 = await executeSonarFillInBrowser(page, testProfile);
  console.log('Step 2-3 result:', res23);
  const selectedFacultyText = await page.$eval('#lbx_GKB', el => el.options[el.selectedIndex]?.text);
  console.log('Selected Faculty:', selectedFacultyText);
  if (selectedFacultyText !== '工学部') {
    throw new Error('Step 2-3 verification failed: ' + selectedFacultyText);
  }
  await page.click('#lkb_Next_GK');
  await page.waitForTimeout(3000);

  // Step 2-4: Dept, Bunri, Keito Selection
  console.log('=== Step 2-4: Department, Bunri, Keito Selection ===');
  const res24 = await executeSonarFillInBrowser(page, testProfile);
  console.log('Step 2-4 result:', res24);
  const deptText = await page.$eval('#lbx_GKK', el => el.options[el.selectedIndex]?.text);
  const bnrVal = await page.$eval('#ddl_Bnr', el => el.value);
  const keitoText = await page.$eval('#ddl_GKKType', el => el.options[el.selectedIndex]?.text);
  console.log(`Dept: ${deptText}, Bunri: ${bnrVal}, Keito: ${keitoText}`);

  if (!deptText.includes('電子') || bnrVal !== '1' || !keitoText.includes('工学/電気通信工学')) {
    throw new Error(`Step 2-4 verification failed: Dept=${deptText}, Bunri=${bnrVal}, Keito=${keitoText}`);
  }

  console.log('=== SONAR ATS FULL WIZARD TEST PASSED! ✅ ===');
  await browser.close();
})();

async function executeSonarFillInBrowser(page, profile) {
  return page.evaluate((p) => {
    const setVal = (sel, val) => {
      const el = document.querySelector(sel);
      if (!el || val === undefined) return false;
      el.value = String(val);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    };
    const setSel = (sel, val) => {
      const el = document.querySelector(sel);
      if (!el) return false;
      for (let i = 0; i < el.options.length; i++) {
        if (el.options[i].value === String(val) || el.options[i].text === String(val) || el.options[i].text.includes(String(val))) {
          el.selectedIndex = i;
          el.dispatchEvent(new Event('change', { bubbles: true }));
          return true;
        }
      }
      return false;
    };
    const setChk = (el, checked = true) => {
      if (!el) return false;
      el.checked = checked;
      el.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    };

    const sn = p.education?.sonar || {};
    const edu = p.education || {};

    // Step 2-4: Dept, Bunri, Keito
    if (document.querySelector('#lbx_GKK') || document.querySelector('#ddl_Bnr') || document.querySelector('#ddl_GKKType')) {
      const targetDept = sn.departmentName || edu.departmentName || '';
      const deptSelect = document.querySelector('#lbx_GKK');
      if (deptSelect && targetDept) {
        for (let i = 0; i < deptSelect.options.length; i++) {
          if (deptSelect.options[i].text.includes(targetDept) || targetDept.includes(deptSelect.options[i].text)) {
            deptSelect.selectedIndex = i;
            deptSelect.dispatchEvent(new Event('change', { bubbles: true }));
            break;
          }
        }
      }
      const bunriVal = edu.bunri === 'ri' ? '2' : (edu.bunri === 'other' ? '3' : '1');
      setSel('#ddl_Bnr', bunriVal);

      // Keito
      const targetKeito = sn.keitoName || '';
      const keitoSelect = document.querySelector('#ddl_GKKType');
      if (keitoSelect && targetKeito) {
        const normalize = str => (str || '').replace(/[／]/g, '/').replace(/[\s　]/g, '').trim();
        const normTarget = normalize(targetKeito);
        for (let i = 0; i < keitoSelect.options.length; i++) {
          const normOpt = normalize(keitoSelect.options[i].text);
          if (normOpt && (normOpt === normTarget || normOpt.includes(normTarget) || normTarget.includes(normOpt))) {
            keitoSelect.selectedIndex = i;
            keitoSelect.dispatchEvent(new Event('change', { bubbles: true }));
            break;
          }
        }
      }
      return { step: 'dept-keito', success: true };
    }

    // Step 2-3: Faculty
    if (document.querySelector('#lbx_GKB')) {
      const targetFaculty = sn.facultyName || edu.facultyName || '';
      setSel('#lbx_GKB', targetFaculty);
      return { step: 'faculty', success: true };
    }

    // Step 2-2: School Name
    if (document.querySelector('#lbx_GK')) {
      const targetSchool = sn.schoolName || edu.schoolName || '';
      setSel('#lbx_GK', targetSchool);
      return { step: 'school-name', success: true };
    }

    // Step 2-1: School Search Options (GKType & Initial)
    if (document.querySelector('#lbx_GKType') && document.querySelector('#lbx_Initial')) {
      setSel('#lbx_GKType', sn.schoolTypeCategory || '1');
      setSel('#lbx_Initial', 'トド');
      return { step: 'school-search', success: true };
    }

    // Step 1: Profile
    if (document.querySelector('#tbx_name1')) {
      setVal('#tbx_name1', p.personal.lastName);
      setVal('#tbx_name2', p.personal.firstName);
      setVal('#tbx_kana1', p.personal.lastNameKana);
      setVal('#tbx_kana2', p.personal.firstNameKana);
      setVal('#tbx_mail', p.contact.email);
      setVal('#tbx_mail_R', p.contact.email);
      const sexRadio = document.getElementById('rbt_sex1');
      if (sexRadio) setChk(sexRadio, true);
      setSel('#ddl_birthY', p.personal.birthYear);
      setSel('#ddl_birthM', '4');
      setSel('#ddl_birthD', '15');
      setVal('#tbx_keitai1', p.contact.mobile1);
      setVal('#tbx_keitai2', p.contact.mobile2);
      setVal('#tbx_keitai3', p.contact.mobile3);
      setVal('#tbx_zip1', p.address.postalCode1);
      setVal('#tbx_zip2', p.address.postalCode2);
      setSel('#ddl_ken', '13');
      setVal('#tbx_addr1', p.address.cityAndStreet);
      setVal('#tbx_addr2', p.address.building);
      setVal('#tbx_kzip1', p.address.postalCode1);
      setVal('#tbx_kzip2', p.address.postalCode2);
      setSel('#ddl_kken', '13');
      setVal('#tbx_kaddr1', p.address.cityAndStreet);
      setVal('#tbx_kaddr2', p.address.building);
      const kflg = document.getElementById('cbx_kflg');
      if (kflg) setChk(kflg, true);
      return { step: 'profile', success: true };
    }
  }, profile);
}
