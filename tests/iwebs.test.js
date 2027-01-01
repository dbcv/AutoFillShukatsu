import { chromium } from 'playwright';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  console.log('Navigating to boj2028 entry page...');
  await page.goto('https://mypage.3070.i-webs.jp/boj2028/');
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
    page.click('#first_access')
  ]);
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
    page.click('text="同意する"')
  ]);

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
      facultyName: '経済学部',
      departmentName: '経済学科',
      bunri: 'bun',
      graduationYear: '2028',
      graduationMonth: '03',
      graduationStatus: 'expected'
    }
  };

  const getPrefCode = (pref) => pref === '東京都' ? '13' : '01';
  
  const fillResult = await page.evaluate(({ profile, prefCode }) => {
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

    let count = 0;
    if (setVal('input[name="kname1"]', profile.personal.lastName)) count++;
    if (setVal('input[name="kname2"]', profile.personal.firstName)) count++;
    if (setVal('input[name="yname1"]', profile.personal.lastNameKana)) count++;
    if (setVal('input[name="yname2"]', profile.personal.firstNameKana)) count++;

    if (setSel('select[name="ybirth"]', profile.personal.birthYear)) count++;
    if (setSel('select[name="mbirth"]', profile.personal.birthMonth)) count++;
    if (setSel('select[name="dbirth"]', profile.personal.birthDay)) count++;

    if (setVal('input[name="gyubin1"]', profile.address.postalCode1)) count++;
    if (setVal('input[name="gyubin2"]', profile.address.postalCode2)) count++;
    if (setSel('select[name="gken"]', prefCode)) count++;
    if (setVal('input[name="gadrs1"]', profile.address.cityAndStreet)) count++;
    if (setVal('input[name="gadrs2"]', profile.address.building)) count++;

    if (setVal('input[name="gtel1"]', profile.contact.phone1)) count++;
    if (setVal('input[name="gtel2"]', profile.contact.phone2)) count++;
    if (setVal('input[name="gtel3"]', profile.contact.phone3)) count++;
    if (setVal('input[name="kttel1"]', profile.contact.mobile1)) count++;
    if (setVal('input[name="kttel2"]', profile.contact.mobile2)) count++;
    if (setVal('input[name="kttel3"]', profile.contact.mobile3)) count++;

    const chk = document.querySelector('input[name="adch"]');
    if (chk) { chk.checked = true; chk.dispatchEvent(new Event('change', { bubbles: true })); count++; }

    if (setSel('select[name="syear"]', profile.education.graduationYear)) count++;
    if (setSel('select[name="smonth"]', profile.education.graduationMonth)) count++;
    if (setSel('select[name="shikbn"]', '0')) count++;

    const [acc, dom] = profile.contact.email.split('@');
    if (setVal('input[name="account1"]', acc)) count++;
    if (setVal('input[name="domain1"]', dom)) count++;
    if (setVal('input[name="account2"]', acc)) count++;
    if (setVal('input[name="domain2"]', dom)) count++;

    return { count };
  }, { profile: testProfile, prefCode: getPrefCode(testProfile.address.prefecture) });

  console.log(`Fill completed: ${fillResult.count} fields filled.`);
  await browser.close();
})();
