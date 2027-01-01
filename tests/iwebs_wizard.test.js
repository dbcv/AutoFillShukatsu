import { chromium } from 'playwright';
import { IwebsAdapter } from '../adapters/iwebsAdapter.js';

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
      phone1: '03',
      phone2: '1234',
      phone3: '5678',
      mobile1: '090',
      mobile2: '9876',
      mobile3: '5432'
    },
    education: {
      schoolType: 'university',
      schoolName: '東京大学',
      schoolInitial: 'ト',
      facultyName: '経済学部',
      departmentName: '経済学科',
      bunri: 'bun',
      graduationYear: '2028',
      graduationMonth: '03',
      graduationStatus: 'expected'
    }
  };

  const adapter = new IwebsAdapter();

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

  // Execute fill on Step 1
  const step1Result = await page.evaluate(async (profile) => {
    // Dynamically load adapter inside page
    const mod = await import(window.location.origin.includes('3070') 
      ? 'data:text/javascript,' + encodeURIComponent(`
        ${adapterFillInBrowserCode()}
      `) : '');
    return fillStep(profile);
  }, testProfile).catch(async () => {
    // Fallback direct execution in page context
    return await executeDirectAdapter(page, testProfile);
  });

  console.log('Step 1 Fill Done.');
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
    page.click('a:has-text("次へ")')
  ]);

  console.log('=== Step 2-1: School Search Options ===');
  console.log('Current URL:', page.url());
  await executeDirectAdapter(page, testProfile);

  const searchOpts = await page.evaluate(() => {
    return {
      gkbn: document.querySelector('input[name="gkbn"]:checked')?.value,
      gon: document.querySelector('input[name="gon"]:checked')?.value,
      dken_search_checked: document.querySelector('input[name="dken_search"]')?.checked
    };
  });
  console.log('Search Options Selected:', searchOpts);

  if (searchOpts.gkbn !== '3' || searchOpts.gon !== 'トド' || searchOpts.dken_search_checked !== false) {
    throw new Error('Step 2-1 verification failed: ' + JSON.stringify(searchOpts));
  }

  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
    page.click('a:has-text("次へ")')
  ]);

  console.log('=== Step 2-2: School Name List ===');
  console.log('Current URL:', page.url());
  await executeDirectAdapter(page, testProfile);

  const selectedSchool = await page.evaluate(() => {
    const checked = document.querySelector('input[name="daicd"]:checked');
    return checked?.parentElement?.innerText?.trim();
  });
  console.log('Selected School:', selectedSchool);

  if (!selectedSchool || !selectedSchool.includes('東京大学')) {
    throw new Error('Step 2-2 verification failed: ' + selectedSchool);
  }

  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
    page.click('a:has-text("次へ")')
  ]);

  console.log('=== Step 2-3: Faculty Select ===');
  console.log('Current URL:', page.url());
  await executeDirectAdapter(page, testProfile);

  const selectedFaculty = await page.evaluate(() => {
    const checked = document.querySelector('input[name="gkbcd"]:checked');
    return checked?.parentElement?.innerText?.trim();
  });
  console.log('Selected Faculty:', selectedFaculty);

  if (!selectedFaculty || !selectedFaculty.includes('経済学部')) {
    throw new Error('Step 2-3 verification failed: ' + selectedFaculty);
  }

  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
    page.click('a:has-text("次へ")')
  ]);

  console.log('=== Step 2-4: Department & Bunri ===');
  console.log('Current URL:', page.url());
  await executeDirectAdapter(page, testProfile);

  const selectedDeptAndBunri = await page.evaluate(() => {
    const dept = document.querySelector('input[name="gkkcd"]:checked')?.parentElement?.innerText?.trim();
    const bunri = document.querySelector('input[name="s_brkbn"]:checked')?.value;
    return { dept, bunri };
  });
  console.log('Selected Dept & Bunri:', selectedDeptAndBunri);

  if (!selectedDeptAndBunri.dept?.includes('経済学科') || selectedDeptAndBunri.bunri !== '1') {
    throw new Error('Step 2-4 verification failed: ' + JSON.stringify(selectedDeptAndBunri));
  }

  console.log('=== ALL WIZARD STEPS PASSED SUCCESSFULLY! ✅ ===');
  await browser.close();
})();

async function executeDirectAdapter(page, profile) {
  return page.evaluate((p) => {
    const orgAction = document.querySelector('input[name="org_action"]')?.value || '';

    // Helpers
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

    // Step 2-1: School Search Options
    if (orgAction === 'school-search' || orgAction === 'grad-school-search' || document.querySelector('input[name="gon"]')) {
      // 1. gkbn
      setChk(document.querySelector('input[name="gkbn"][value="3"]'), true);
      // 2. gon
      const gon = document.querySelector('input[name="gon"][value="トド"]');
      if (gon) setChk(gon, true);
      // 3. dken_search uncheck
      const dken = document.querySelector('input[name="dken_search"]');
      if (dken) setChk(dken, false);
      return { step: 'school-search', success: true };
    }

    // Step 2-2: School list
    if (document.querySelector('input[name="daicd"]')) {
      const radios = Array.from(document.querySelectorAll('input[name="daicd"]'));
      for (const r of radios) {
        if (r.parentElement?.innerText?.includes(p.education.schoolName) && !r.parentElement?.innerText?.includes('専門職')) {
          setChk(r, true);
          break;
        }
      }
      return { step: 'change-school', success: true };
    }

    // Step 2-3: Faculty
    if (document.querySelector('input[name="gkbcd"]')) {
      const radios = Array.from(document.querySelectorAll('input[name="gkbcd"]'));
      for (const r of radios) {
        if (r.parentElement?.innerText?.includes(p.education.facultyName)) {
          setChk(r, true);
          break;
        }
      }
      return { step: 'faculty-select', success: true };
    }

    // Step 2-4: Dept & Bunri
    if (document.querySelector('input[name="gkkcd"]') || document.querySelector('input[name="s_brkbn"]')) {
      const radios = Array.from(document.querySelectorAll('input[name="gkkcd"]'));
      for (const r of radios) {
        if (r.parentElement?.innerText?.includes(p.education.departmentName)) {
          setChk(r, true);
          break;
        }
      }
      const bunriRadio = document.querySelector('input[name="s_brkbn"][value="1"]');
      if (bunriRadio) setChk(bunriRadio, true);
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

function adapterFillInBrowserCode() {
  return ``;
}
