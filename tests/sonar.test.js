import { chromium } from 'playwright';
import { SonarAdapter } from '../adapters/sonarAdapter.js';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  console.log('1. Navigating to DAISO SONAR ATS Job Detail...');
  await page.goto('https://daiso.snar.jp/jobboard/detail.aspx?id=f8NN0lMo5dvIoY2Ue3rD3Q');
  
  // Click 応募
  console.log('2. Clicking 応募 (#lkb_Apply)...');
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded' }),
    page.click('#lkb_Apply')
  ]);

  // Click 同意する
  console.log('3. Clicking 同意する (#lkb_Agree)...');
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded' }).catch(() => {}),
    page.click('#lkb_Agree')
  ]);
  await page.waitForTimeout(2000);

  console.log('4. On Apply page:', page.url());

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
      mobile3: '5432',
      phone1: '03',
      phone2: '1234',
      phone3: '5678'
    }
  };

  // Run fill logic on SONAR page
  const fillResult = await page.evaluate((p) => {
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

    let count = 0;
    if (setVal('#tbx_name1', p.personal.lastName)) count++;
    if (setVal('#tbx_name2', p.personal.firstName)) count++;
    if (setVal('#tbx_kana1', p.personal.lastNameKana)) count++;
    if (setVal('#tbx_kana2', p.personal.firstNameKana)) count++;
    if (setVal('#tbx_mail', p.contact.email)) count++;
    if (setVal('#tbx_mail_R', p.contact.email)) count++;

    const sexRadio = document.getElementById('rbt_sex1');
    if (sexRadio && setChk(sexRadio, true)) count++;

    if (setSel('#ddl_birthY', p.personal.birthYear)) count++;
    if (setSel('#ddl_birthM', '4')) count++;
    if (setSel('#ddl_birthD', '15')) count++;

    if (setVal('#tbx_keitai1', p.contact.mobile1)) count++;
    if (setVal('#tbx_keitai2', p.contact.mobile2)) count++;
    if (setVal('#tbx_keitai3', p.contact.mobile3)) count++;

    if (setVal('#tbx_tel11', p.contact.phone1)) count++;
    if (setVal('#tbx_tel12', p.contact.phone2)) count++;
    if (setVal('#tbx_tel13', p.contact.phone3)) count++;

    if (setVal('#tbx_zip1', p.address.postalCode1)) count++;
    if (setVal('#tbx_zip2', p.address.postalCode2)) count++;
    if (setSel('#ddl_ken', '13')) count++;

    if (setVal('#tbx_addr1', p.address.cityAndStreet)) count++;
    if (setVal('#tbx_addr2', p.address.building)) count++;

    const kflg = document.getElementById('cbx_kflg');
    if (kflg && setChk(kflg, true)) count++;

    return { count };
  }, testProfile);

  console.log(`5. Fill Result Count: ${fillResult.count}`);

  // Verify DOM values
  const verified = await page.evaluate(() => {
    return {
      name: `${document.querySelector('#tbx_name1')?.value} ${document.querySelector('#tbx_name2')?.value}`,
      kana: `${document.querySelector('#tbx_kana1')?.value} ${document.querySelector('#tbx_kana2')?.value}`,
      mail: document.querySelector('#tbx_mail')?.value,
      mail_R: document.querySelector('#tbx_mail_R')?.value,
      sex: document.querySelector('#rbt_sex1')?.checked,
      birth: `${document.querySelector('#ddl_birthY')?.value}/${document.querySelector('#ddl_birthM')?.value}/${document.querySelector('#ddl_birthD')?.value}`,
      keitai: `${document.querySelector('#tbx_keitai1')?.value}-${document.querySelector('#tbx_keitai2')?.value}-${document.querySelector('#tbx_keitai3')?.value}`,
      zip: `${document.querySelector('#tbx_zip1')?.value}-${document.querySelector('#tbx_zip2')?.value}`,
      ken: document.querySelector('#ddl_ken')?.value,
      addr: `${document.querySelector('#tbx_addr1')?.value} ${document.querySelector('#tbx_addr2')?.value}`,
      kflg: document.querySelector('#cbx_kflg')?.checked
    };
  });

  console.log('6. Verified DOM Values on SONAR ATS:', JSON.stringify(verified, null, 2));

  // Assertions
  const pass = 
    verified.name === '山田 太郎' &&
    verified.kana === 'ヤマダ タロウ' &&
    verified.mail === 'yamada.taro@example.com' &&
    verified.mail_R === 'yamada.taro@example.com' &&
    verified.sex === true &&
    verified.birth === '2004/4/15' &&
    verified.keitai === '090-9876-5432' &&
    verified.zip === '100-0001' &&
    verified.ken === '13' &&
    verified.addr === '千代田区千代田1-1 千代田ビル201' &&
    verified.kflg === true;

  console.log('7. TEST STATUS:', pass ? 'SONAR ATS ALL ASSERTIONS PASSED ✅' : 'FAILED ❌');
  await browser.close();
})();
