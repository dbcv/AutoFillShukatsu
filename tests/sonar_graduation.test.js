import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

/**
 * 実際の profileSchema.js / baseAdapter.js / sonarAdapter.js をそのままページ内で実行するヘルパー
 */
function buildAdapterBundleSource() {
  const schemaSrc = fs.readFileSync(path.join(rootDir, 'common/profileSchema.js'), 'utf8')
    .replace(/export\s+/g, '');
  const baseSrc = fs.readFileSync(path.join(rootDir, 'adapters/baseAdapter.js'), 'utf8')
    .replace(/export\s+/g, '');
  const sonarSrc = fs.readFileSync(path.join(rootDir, 'adapters/sonarAdapter.js'), 'utf8')
    .replace(/import\s+[\s\S]*?from\s+['"][^'"]+['"];?/g, '')
    .replace(/export\s+/g, '');

  return `
    (() => {
      ${schemaSrc}
      ${baseSrc}
      ${sonarSrc}
      window.__SonarAdapter = SonarAdapter;
      window.__BaseAdapter = BaseAdapter;
    })();
  `;
}

async function runUnitTests(browser) {
  console.log('=== 1. Unit Tests: SonarAdapter graduation date & BaseAdapter.setSelectValue ===');
  const page = await browser.newPage();
  const bundleSrc = buildAdapterBundleSource();

  // Case A: ddl_sotsuyY / ddl_sotsuyM (unpadded options, zero-padded profile month "03")
  await page.setContent(`
    <table>
      <tr><td>氏名</td><td><input id="tbx_name1"><input id="tbx_name2"></td></tr>
      <tr id="input19">
        <td id="th_sotsuy" class="td01">卒業年月*</td>
        <td>
          <select id="ddl_sotsuyY" name="ddl_sotsuyY">
            <option value=""></option>
            <option value="2026">2026</option>
            <option value="2027">2027</option>
            <option value="2028">2028</option>
          </select>
          <select id="ddl_sotsuyM" name="ddl_sotsuyM">
            <option value=""></option>
            <option value="1">1</option>
            <option value="2">2</option>
            <option value="3">3</option>
            <option value="10">10</option>
            <option value="12">12</option>
          </select>
        </td>
      </tr>
    </table>
  `);
  await page.addScriptTag({ content: bundleSrc });
  const resA = await page.evaluate(async () => {
    const adapter = new window.__SonarAdapter();
    const res = await adapter.fill({
      personal: { lastName: '山田', firstName: '太郎' },
      education: { graduationYear: '2028', graduationMonth: '03' }
    }, document);
    return {
      res,
      year: document.querySelector('#ddl_sotsuyY').value,
      month: document.querySelector('#ddl_sotsuyM').value
    };
  });
  assert.strictEqual(resA.year, '2028', 'Case A year should be 2028');
  assert.strictEqual(resA.month, '3', 'Case A month should be 3');
  assert.strictEqual(resA.res.success, true);
  console.log('  ✓ Case A passed (ddl_sotsuyY/ddl_sotsuyM, "03" -> "3")');

  // Case B: Month "01" must NOT collide with "10" when options are zero-padded ("01".."12")
  await page.setContent(`
    <table>
      <tr>
        <td class="td01">卒業予定年月</td>
        <td>
          <select id="ctl00_ddl_sotsuY">
            <option value=""></option>
            <option value="2027">2027年</option>
            <option value="2028">2028年</option>
          </select>
          <select id="ctl00_ddl_sotsuM">
            <option value=""></option>
            <option value="10">10月</option>
            <option value="01">01月</option>
            <option value="03">03月</option>
          </select>
        </td>
      </tr>
    </table>
  `);
  await page.addScriptTag({ content: bundleSrc });
  const resB = await page.evaluate(async () => {
    const adapter = new window.__SonarAdapter();
    const res = await adapter.fill({
      education: { graduationYear: '２０２７', graduationMonth: '０１' }
    }, document);
    return {
      res,
      year: document.querySelector('#ctl00_ddl_sotsuY').value,
      month: document.querySelector('#ctl00_ddl_sotsuM').value
    };
  });
  assert.strictEqual(resB.year, '2027', 'Case B full-width year should match 2027');
  assert.strictEqual(resB.month, '01', 'Case B month 01 should not match 10');
  assert.strictEqual(resB.res.filledCount, 2);
  console.log('  ✓ Case B passed (prefixed ddl_sotsuY/M, full-width digits, "01" vs "10")');

  // Case C: Label-based fallback (both split selects and combined YYYY年M月 select) + nested table guard
  await page.setContent(`
    <table>
      <tr>
        <td>外側のセル</td>
        <td>
          <table>
            <tr>
              <td class="td01">生年月日</td>
              <td>
                <select id="birthY"><option value=""></option><option value="2004">2004</option><option value="2027">2027</option></select>
                <select id="birthM"><option value=""></option><option value="3">3</option></select>
              </td>
            </tr>
            <tr>
              <td class="td01">出身高校卒業年月</td>
              <td>
                <select id="hsY"><option value=""></option><option value="2027">2027</option></select>
                <select id="hsM"><option value=""></option><option value="3">3</option></select>
              </td>
            </tr>
            <tr>
              <td class="td01">卒業年月*</td>
              <td>
                <select id="custom_ym">
                  <option value=""></option>
                  <option value="202603">2026年3月</option>
                  <option value="202703">2027年3月</option>
                </select>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  `);
  await page.addScriptTag({ content: bundleSrc });
  const resC = await page.evaluate(async () => {
    const adapter = new window.__SonarAdapter();
    const res = await adapter.fill({
      education: { graduationYear: '2027', graduationMonth: '03' }
    }, document);
    return {
      res,
      birthY: document.querySelector('#birthY').value,
      hsY: document.querySelector('#hsY').value,
      customYm: document.querySelector('#custom_ym').value
    };
  });
  assert.strictEqual(resC.birthY, '', 'Case C must not touch birthY');
  assert.strictEqual(resC.hsY, '', 'Case C must not touch high school graduation');
  assert.strictEqual(resC.customYm, '202703', 'Case C must select combined YYYYMM option');
  console.log('  ✓ Case C passed (label fallback, combined YYYYMM, nested table & high-school guard)');

  // Case D: BaseAdapter.setSelectValue must not match empty option "" on miss
  await page.setContent(`
    <select id="s">
      <option value=""></option>
      <option value="1">1</option>
      <option value="2">2</option>
    </select>
  `);
  await page.addScriptTag({ content: bundleSrc });
  const resD = await page.evaluate(() => {
    const base = new window.__BaseAdapter('test');
    const matched = base.setSelectValue(document.querySelector('#s'), '99');
    return { matched, val: document.querySelector('#s').value };
  });
  assert.strictEqual(resD.matched, false, 'Case D should return false when no option matches');
  assert.strictEqual(resD.val, '', 'Case D should leave select unchanged');
  console.log('  ✓ Case D passed (BaseAdapter.setSelectValue ignores empty placeholder option)');

  await page.close();
}

async function runLiveSkylarkTest(browser) {
  console.log('\n=== 2. Live E2E Test: https://skylark.snar.jp/jobboard/apply.aspx ===');
  const page = await browser.newPage();
  const bundleSrc = buildAdapterBundleSource();

  await page.goto('https://skylark.snar.jp/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#rpt_GroupItem_lkb_Apply_1', { timeout: 15000 });
  await Promise.all([
    page.waitForNavigation({ waitUntil: 'domcontentloaded' }).catch(() => {}),
    page.click('#rpt_GroupItem_lkb_Apply_1')
  ]);
  await page.waitForSelector('#lkb_Agree', { timeout: 15000 });
  await page.click('#lkb_Agree');
  await page.waitForSelector('#tbx_name1', { timeout: 15000 });
  console.log('  On Apply page:', page.url());

  await page.addScriptTag({ content: bundleSrc });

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
    },
    education: {
      schoolType: 'university',
      graduationYear: '2027',
      graduationMonth: '03',
      graduationStatus: 'expected'
    }
  };

  const result = await page.evaluate(async (profile) => {
    const adapter = new window.__SonarAdapter();
    const fillResult = await adapter.fill(profile, document);
    return {
      fillResult,
      sotsuyY: document.querySelector('#ddl_sotsuyY')?.value,
      sotsuyM: document.querySelector('#ddl_sotsuyM')?.value,
      name: `${document.querySelector('#tbx_name1')?.value} ${document.querySelector('#tbx_name2')?.value}`,
      birth: `${document.querySelector('#ddl_birthY')?.value}/${document.querySelector('#ddl_birthM')?.value}/${document.querySelector('#ddl_birthD')?.value}`
    };
  }, testProfile);

  console.log('  Fill result:', JSON.stringify(result, null, 2));

  assert.strictEqual(result.fillResult.success, true);
  assert.strictEqual(result.sotsuyY, '2027', 'Live Skylark #ddl_sotsuyY should be 2027');
  assert.strictEqual(result.sotsuyM, '3', 'Live Skylark #ddl_sotsuyM should be 3');
  assert.strictEqual(result.name, '山田 太郎');
  assert.strictEqual(result.birth, '2004/4/15');

  // Verify clicking 次へ advances past Step 1 without graduation date validation error
  await page.click('#lkb_Next_Prf');
  await page.waitForSelector('#lbx_GKType', { timeout: 15000 });
  console.log('  ✓ Advanced cleanly past Step 1 to School Selection (#lbx_GKType)!');

  await page.close();
}

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    await runUnitTests(browser);
    await runLiveSkylarkTest(browser);
    console.log('\n=== SONAR GRADUATION DATE TESTS ALL PASSED ✅ ===');
  } finally {
    await browser.close();
  }
})();
