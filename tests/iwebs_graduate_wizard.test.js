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
      birthYear: '2002',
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
      phone1: '03',
      phone2: '1234',
      phone3: '5678',
      mobile1: '090',
      mobile2: '9876',
      mobile3: '5432'
    },
    education: {
      schoolType: 'graduate',
      schoolName: '東京大学大学院',
      schoolInitial: 'ト',
      facultyName: '経済学研究科',
      departmentName: '経済専攻',
      bunri: 'bun',
      graduationYear: '2026',
      graduationMonth: '03',
      graduationStatus: 'expected',
      undergrad: {
        schoolName: '東京大学',
        schoolInitial: 'ト',
        facultyName: '経済学部',
        departmentName: '経済学科',
        entranceYear: '2020',
        entranceMonth: '04',
        graduationYear: '2024',
        graduationMonth: '03'
      }
    }
  };

  console.log('=== Step 1: Entry & Personal Info ===');
  await page.goto('https://mypage.3070.i-webs.jp/boj2028/');
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
    page.click('#first_access')
  ]);
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
    page.click('text="同意する"')
  ]);

  await executeAdapterInBrowser(page, testProfile);
  console.log('Step 1 Fill Done.');
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
    page.click('a:has-text("次へ")')
  ]);

  console.log('=== Step 2-1: Graduate School Search Options ===');
  await executeAdapterInBrowser(page, testProfile);
  const gradSearchOpts = await page.evaluate(() => ({
    gkbn: document.querySelector('input[name="gkbn"]:checked')?.value,
    gon: document.querySelector('input[name="gon"]:checked')?.value,
    dken_search: document.querySelector('input[name="dken_search"]')?.checked
  }));
  console.log('Grad Search Opts:', gradSearchOpts);
  if (gradSearchOpts.gkbn !== '2') throw new Error('Grad school gkbn should be 2 (修士)');

  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
    page.click('a:has-text("次へ")')
  ]);

  console.log('=== Step 2-2: Graduate School Name List ===');
  await executeAdapterInBrowser(page, testProfile);
  const selectedGradSchool = await page.evaluate(() => document.querySelector('input[name="daicd"]:checked')?.closest('li')?.innerText?.trim());
  console.log('Selected Grad School:', selectedGradSchool);
  if (!selectedGradSchool || selectedGradSchool !== '東京大学') throw new Error('Grad school mismatch: ' + selectedGradSchool);

  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
    page.click('a:has-text("次へ")')
  ]);

  console.log('=== Step 2-3: Graduate Faculty (研究科) List ===');
  await executeAdapterInBrowser(page, testProfile);
  const selectedGradFaculty = await page.evaluate(() => document.querySelector('input[name="gkbcd"]:checked')?.parentElement?.innerText?.trim());
  console.log('Selected Grad Faculty:', selectedGradFaculty);
  if (!selectedGradFaculty.includes('経済')) throw new Error('Grad faculty mismatch: ' + selectedGradFaculty);

  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
    page.click('a:has-text("次へ")')
  ]);

  console.log('=== Step 2-4: Graduate Dept (専攻) & Bunri ===');
  await executeAdapterInBrowser(page, testProfile);
  const gradDept = await page.evaluate(() => ({
    deptChecked: !!document.querySelector('input[name="gkkcd"]:checked'),
    bunri: document.querySelector('input[name="s_brkbn"]:checked')?.value
  }));
  console.log('Grad Dept & Bunri:', gradDept);
  if (!gradDept.deptChecked || gradDept.bunri !== '1') throw new Error('Grad dept/bunri failed');

  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
    page.click('a:has-text("次へ")')
  ]);

  console.log('=== Step 2-5: Undergrad School Search Options ===');
  await executeAdapterInBrowser(page, testProfile);
  const ugSearchOpts = await page.evaluate(() => ({
    gkbn: document.querySelector('input[name="gkbn"]:checked')?.value,
    gon: document.querySelector('input[name="gon"]:checked')?.value,
    dken_search: document.querySelector('input[name="dken_search"]')?.checked
  }));
  console.log('Undergrad Search Opts:', ugSearchOpts);
  if (ugSearchOpts.gkbn !== '3') throw new Error('Undergrad gkbn should be 3 (大学)');

  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
    page.click('a:has-text("次へ")')
  ]);

  console.log('=== Step 2-6: Undergrad School Name List ===');
  await executeAdapterInBrowser(page, testProfile);
  const selectedUgSchool = await page.evaluate(() => document.querySelector('input[name="daicd"]:checked')?.closest('li')?.innerText?.trim());
  console.log('Selected Undergrad School:', selectedUgSchool);
  if (selectedUgSchool !== '東京大学') throw new Error('Undergrad school mismatch: ' + selectedUgSchool);

  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
    page.click('a:has-text("次へ")')
  ]);

  console.log('=== Step 2-7: Undergrad Faculty List ===');
  await executeAdapterInBrowser(page, testProfile);
  const selectedUgFaculty = await page.evaluate(() => document.querySelector('input[name="gkbcd"]:checked')?.parentElement?.innerText?.trim());
  console.log('Selected Undergrad Faculty:', selectedUgFaculty);
  if (!selectedUgFaculty.includes('経済学部')) throw new Error('Undergrad faculty mismatch (should be 経済学部): ' + selectedUgFaculty);

  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
    page.click('a:has-text("次へ")')
  ]);

  console.log('=== Step 2-8: Undergrad Dept & Entrance/Grad Dates ===');
  await executeAdapterInBrowser(page, testProfile);
  const ugDeptAndDates = await page.evaluate(() => ({
    dept: document.querySelector('input[name="gkkcd"]:checked')?.parentElement?.innerText?.trim(),
    sgnyear: document.querySelector('select[name="sgnyear"]')?.value,
    sgnmonth: document.querySelector('select[name="sgnmonth"]')?.value,
    sgsyear: document.querySelector('select[name="sgsyear"]')?.value,
    sgsmonth: document.querySelector('select[name="sgsmonth"]')?.value
  }));
  console.log('Undergrad Dept & Dates result:', ugDeptAndDates);

  if (
    !ugDeptAndDates.dept?.includes('経済学科') ||
    ugDeptAndDates.sgnyear !== '2020' ||
    ugDeptAndDates.sgnmonth !== '04' ||
    ugDeptAndDates.sgsyear !== '2024' ||
    ugDeptAndDates.sgsmonth !== '03'
  ) {
    throw new Error('Undergrad dept & dates verification failed: ' + JSON.stringify(ugDeptAndDates));
  }

  console.log('=== GRADUATE STUDENT FULL WIZARD TEST PASSED! ✅ ===');
  await browser.close();
})();

async function executeAdapterInBrowser(page, profile) {
  return page.evaluate((p) => {
    const orgAction = document.querySelector('input[name="org_action"]')?.value || '';
    const bodyText = document.body.innerText || '';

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
        if (el.options[i].value === String(val) || el.options[i].text.includes(String(val))) {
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

    // Step 2-1 & 2-5: School Search Options
    if (orgAction === 'school-search' || orgAction === 'grad-school-search' || document.querySelector('input[name="gon"]')) {
      const isUndergrad = orgAction === 'grad-school-search' || bodyText.includes('出身大学') || bodyText.includes('出身学校');
      const targetGkbn = isUndergrad ? '3' : (p.education.schoolType === 'graduate' ? '2' : (p.education.schoolType === 'doctor' ? '1' : '3'));
      
      setChk(document.querySelector(`input[name="gkbn"][value="${targetGkbn}"]`), true);
      const gon = document.querySelector(`input[name="gon"][value="トド"]`);
      if (gon) setChk(gon, true);
      const dken = document.querySelector('input[name="dken_search"]');
      if (dken) setChk(dken, false);
      return { step: 'school-search', success: true };
    }

    // Step 2-2 & 2-6: School list
    if (document.querySelector('input[name="daicd"]')) {
      const isUndergrad = bodyText.includes('出身大学') || bodyText.includes('出身学校');
      let targetSchool = isUndergrad ? (p.education.undergrad?.schoolName || '') : (p.education.schoolName || '');
      let normalizedTarget = targetSchool.replace(/大学院.*$/, '').replace(/（大学院.*$/, '').trim();
      if (!normalizedTarget.endsWith('大学') && !normalizedTarget.endsWith('校') && !normalizedTarget.endsWith('大')) {
        normalizedTarget += '大学';
      }

      const radios = Array.from(document.querySelectorAll('input[name="daicd"]'));
      for (const r of radios) {
        const li = r.closest('li') || r.parentElement;
        const text = (li ? li.innerText : r.nextSibling?.textContent || '').trim();
        if (text === normalizedTarget || text === targetSchool) {
          setChk(r, true);
          break;
        }
      }
      return { step: 'change-school', success: true };
    }

    // Step 2-3 & 2-7: Faculty
    if (document.querySelector('input[name="gkbcd"]')) {
      const radios = Array.from(document.querySelectorAll('input[name="gkbcd"]'));
      const allLabels = radios.map(r => (r.closest('li') ? r.closest('li').innerText : r.nextSibling?.textContent || '').trim());
      const isGradResearch = allLabels.some(l => l.includes('研究科') || l.includes('学府') || l.includes('教育部'));

      let targetFaculty = '';
      if (isGradResearch) {
        targetFaculty = p.education.facultyName || '';
      } else {
        const isGradStudent = p.education.schoolType === 'graduate' || p.education.schoolType === 'doctor';
        targetFaculty = (isGradStudent && p.education.undergrad?.facultyName) ? p.education.undergrad.facultyName : (p.education.facultyName || '');
      }

      const cleanKw = targetFaculty.replace(/(研究科|教育部|学府|学部)$/, '');
      for (const r of radios) {
        const li = r.closest('li') || r.parentElement;
        const text = (li ? li.innerText : r.nextSibling?.textContent || '').trim();
        if (text === targetFaculty || text.includes(targetFaculty) || (cleanKw && text.includes(cleanKw))) {
          setChk(r, true);
          break;
        }
      }
      return { step: 'faculty-select', success: true };
    }

    // Step 2-4 & 2-8: Dept & Dates
    if (document.querySelector('input[name="gkkcd"]') || document.querySelector('input[name="s_brkbn"]') || document.querySelector('select[name="sgnyear"]')) {
      const isGradDept = orgAction === 'grad-dept-select' || !!document.querySelector('select[name="sgnyear"]');
      const targetDept = isGradDept ? (p.education.undergrad?.departmentName || '') : (p.education.departmentName || '');

      const radios = Array.from(document.querySelectorAll('input[name="gkkcd"]'));
      for (const r of radios) {
        if (r.parentElement?.innerText?.includes(targetDept)) {
          setChk(r, true);
          break;
        }
      }
      const bunri = document.querySelector('input[name="s_brkbn"][value="1"]');
      if (bunri) setChk(bunri, true);

      if (isGradDept) {
        const ug = p.education.undergrad || {};
        setSel('select[name="sgnyear"]', ug.entranceYear);
        setSel('select[name="sgnmonth"]', ug.entranceMonth);
        setSel('select[name="sgsyear"]', ug.graduationYear);
        setSel('select[name="sgsmonth"]', ug.graduationMonth);
      }
      return { step: 'dept-select', success: true };
    }

    // Step 1: Personal info
    if (document.querySelector('input[name="kname1"]')) {
      setVal('input[name="kname1"]', p.personal.lastName);
      setVal('input[name="kname2"]', p.personal.firstName);
      setVal('input[name="yname1"]', p.personal.lastNameKana);
      setVal('input[name="yname2"]', p.personal.firstNameKana);
      setSel('select[name="ybirth"]', p.personal.birthYear);
      setSel('select[name="mbirth"]', p.personal.birthMonth);
      setSel('select[name="dbirth"]', p.personal.birthDay);
      setVal('input[name="gyubin1"]', p.address.postalCode1);
      setVal('input[name="gyubin2"]', p.address.postalCode2);
      setSel('select[name="gken"]', '13');
      setVal('input[name="gadrs1"]', '千代田区千代田１－１');
      setVal('input[name="gadrs2"]', '千代田ビル２０１');
      setVal('input[name="gtel1"]', p.contact.phone1);
      setVal('input[name="gtel2"]', p.contact.phone2);
      setVal('input[name="gtel3"]', p.contact.phone3);
      setVal('input[name="kttel1"]', p.contact.mobile1);
      setVal('input[name="kttel2"]', p.contact.mobile2);
      setVal('input[name="kttel3"]', p.contact.mobile3);
      const chk = document.querySelector('input[name="adch"]');
      if (chk) setChk(chk, true);
      setSel('select[name="syear"]', p.education.graduationYear);
      setSel('select[name="smonth"]', p.education.graduationMonth);
      setSel('select[name="shikbn"]', '0');
      const [acc, dom] = p.contact.email.split('@');
      setVal('input[name="account1"]', acc);
      setVal('input[name="domain1"]', dom);
      setVal('input[name="account2"]', acc);
      setVal('input[name="domain2"]', dom);
      return { step: 'personal-info', success: true };
    }
  }, profile);
}
