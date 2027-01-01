import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';
import { DEFAULT_USER_PROFILE } from '../common/profileSchema.js';
import {
  PROFILE_EXPORT_APP,
  PROFILE_SCHEMA_VERSION,
  MAX_IMPORT_FILE_BYTES,
  buildExportFilename,
  serializeProfileExport,
  parseAndValidateProfileImport
} from '../common/profileIO.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const popupPath = path.resolve(__dirname, '../popup/popup.html');

function runUnitTests() {
  console.log('=== 1. Unit Tests: common/profileIO.js ===');

  // 1-1. Filename formatting
  const fname = buildExportFilename(new Date(2027, 0, 5));
  assert.strictEqual(fname, 'mypagefill-profile-20270105.json');
  console.log('  ✓ buildExportFilename');

  // 1-2. Round-trip export & import
  const sampleProfile = {
    personal: {
      lastName: '山田',
      firstName: '太郎',
      lastNameKana: 'ヤマダ',
      firstNameKana: 'タロウ',
      gender: 'male',
      birthYear: '2004',
      birthMonth: '04',
      birthDay: '15',
      unknownNested: 'should-be-stripped'
    },
    address: {
      postalCode1: '100',
      postalCode2: '0001',
      prefecture: '東京都',
      cityAndStreet: '千代田区千代田1-1',
      building: '千代田ビル201'
    },
    contact: {
      email: 'taro@example.com',
      mobileEmail: '',
      phone1: '03',
      phone2: '1234',
      phone3: '5678',
      mobile1: '090',
      mobile2: '9876',
      mobile3: '5432'
    },
    education: {
      schoolType: 'graduate',
      schoolName: '東京大学',
      schoolInitial: 'ト',
      facultyName: '工学系研究科',
      departmentName: '電気系工学専攻',
      bunri: 'ri',
      graduationYear: '2028',
      graduationMonth: '03',
      graduationStatus: 'expected',
      iwebs: {
        schoolName: '東京大学',
        schoolInitial: 'ト',
        facultyName: '工学系研究科',
        departmentName: '電気系工学専攻'
      },
      sonar: {
        schoolTypeCategory: '4',
        schoolName: '東京大学大学院',
        schoolInitial: 'ト',
        facultyName: '工学系研究科',
        departmentName: '電気系工学専攻',
        keitoName: '工学/電気通信工学'
      },
      undergrad: {
        schoolName: '東京大学',
        schoolInitial: 'ト',
        facultyName: '工学部',
        departmentName: '電子情報工学科',
        entranceYear: '2022',
        entranceMonth: '04',
        graduationYear: '2026',
        graduationMonth: '03'
      }
    },
    extraRootField: 'should-not-exist'
  };

  const exportedText = serializeProfileExport(sampleProfile, new Date('2027-01-01T14:00:00.000Z'));
  const parsedRaw = JSON.parse(exportedText);
  assert.strictEqual(parsedRaw.app, PROFILE_EXPORT_APP);
  assert.strictEqual(parsedRaw.schemaVersion, PROFILE_SCHEMA_VERSION);
  assert.strictEqual(parsedRaw.exportedAt, '2027-01-01T14:00:00.000Z');
  assert.strictEqual('extraRootField' in parsedRaw.profile, false);
  assert.strictEqual('unknownNested' in parsedRaw.profile.personal, false);

  const imported = parseAndValidateProfileImport(exportedText);
  assert.strictEqual(imported.profile.personal.lastName, '山田');
  assert.strictEqual(imported.profile.education.sonar.schoolTypeCategory, '4');
  assert.strictEqual(imported.profile.education.undergrad.entranceYear, '2022');
  console.log('  ✓ serializeProfileExport & parseAndValidateProfileImport round-trip');

  // 1-3. Whitelist extraction & default fill on partial profile
  const partialJson = JSON.stringify({
    app: 'mypagefill',
    schemaVersion: 1,
    profile: {
      personal: { lastName: '佐藤', injected: 'evil' },
      unknownGroup: { foo: 'bar' }
    }
  });
  const sanitizedPartial = parseAndValidateProfileImport(partialJson);
  assert.strictEqual(sanitizedPartial.profile.personal.lastName, '佐藤');
  assert.strictEqual(sanitizedPartial.profile.personal.firstName, DEFAULT_USER_PROFILE.personal.firstName);
  assert.strictEqual('injected' in sanitizedPartial.profile.personal, false);
  assert.strictEqual('unknownGroup' in sanitizedPartial.profile, false);
  assert.strictEqual(sanitizedPartial.profile.education.graduationMonth, DEFAULT_USER_PROFILE.education.graduationMonth);
  console.log('  ✓ whitelist extraction & default fill');

  // 1-4. Strict rejection cases
  assert.throws(() => parseAndValidateProfileImport(''), /空/);
  assert.throws(() => parseAndValidateProfileImport('{not json'), /JSON/);
  assert.throws(() => parseAndValidateProfileImport('[]'), /ルート構造/);
  // Raw profile without envelope must be rejected
  assert.throws(() => parseAndValidateProfileImport(JSON.stringify(DEFAULT_USER_PROFILE)), /app 不一致/);
  // Wrong app
  assert.throws(() => parseAndValidateProfileImport(JSON.stringify({ app: 'other', schemaVersion: 1, profile: {} })), /app 不一致/);
  // Wrong schemaVersion
  assert.throws(() => parseAndValidateProfileImport(JSON.stringify({ app: 'mypagefill', schemaVersion: 2, profile: {} })), /未対応/);
  assert.throws(() => parseAndValidateProfileImport(JSON.stringify({ app: 'mypagefill', schemaVersion: '1', profile: {} })), /schemaVersion/);
  // Non-string value
  assert.throws(() => parseAndValidateProfileImport(JSON.stringify({ app: 'mypagefill', schemaVersion: 1, profile: { personal: { birthYear: 2004 } } })), /文字列以外/);
  // Invalid enum value
  assert.throws(() => parseAndValidateProfileImport(JSON.stringify({ app: 'mypagefill', schemaVersion: 1, profile: { personal: { gender: 'unknown' } } })), /許容されていない選択値/);
  assert.throws(() => parseAndValidateProfileImport(JSON.stringify({ app: 'mypagefill', schemaVersion: 1, profile: { address: { prefecture: '火星' } } })), /許容されていない選択値/);
  // Size limit
  const huge = ' '.repeat(MAX_IMPORT_FILE_BYTES + 10);
  assert.throws(() => parseAndValidateProfileImport(huge), /サイズ/);
  console.log('  ✓ strict validation rejection cases');
}

async function runUiTests() {
  console.log('\n=== 2. UI E2E Tests: popup.html export/import & overwrite confirmation ===');
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mypagefill-io-test-'));
  const browser = await chromium.launch({
    headless: true,
    args: ['--allow-file-access-from-files', '--disable-web-security']
  });

  try {
    const context = await browser.newContext({ acceptDownloads: true });
    const page = await context.newPage();

    // 2-1. Standalone tab query parameter check (?tab=profile&mode=import)
    await page.goto(`file://${popupPath}?tab=profile&mode=import`);
    await page.waitForTimeout(200);

    const hasStandaloneClass = await page.evaluate(() => document.body.classList.contains('standalone-tab'));
    const profileTabActive = await page.locator('#profileTab').isVisible();
    const initialHint = await page.locator('#portabilityStatus').textContent();
    assert.strictEqual(hasStandaloneClass, true, 'standalone-tab class should be set in mode=import');
    assert.strictEqual(profileTabActive, true, 'profileTab should open automatically in mode=import');
    assert.ok(initialHint.includes('インポート'), 'import hint should be shown');
    console.log('  ✓ standalone tab (?tab=profile&mode=import) layout & auto-tab switch');

    // 2-2. Save initial profile ("既存 ユーザー", building="旧ビル")
    await page.fill('#p_lastName', '既存');
    await page.fill('#p_firstName', 'ユーザー');
    await page.fill('#p_lastNameKana', 'キゾン');
    await page.fill('#p_firstNameKana', 'ユーザー');
    await page.fill('#p_building', '旧ビル999');
    await page.fill('#p_email', 'old@example.com');
    await page.fill('#p_graduationYear', '2027');
    await page.fill('#p_graduationMonth', '03');
    await page.click('#saveProfileBtn');
    await page.waitForTimeout(200);

    // 2-3. Export saved profile and verify downloaded JSON file
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#exportProfileBtn')
    ]);
    const suggestedName = download.suggestedFilename();
    assert.match(suggestedName, /^mypagefill-profile-\d{8}\.json$/);
    const exportedFilePath = path.join(tmpDir, suggestedName);
    await download.saveAs(exportedFilePath);

    const downloadedJson = JSON.parse(fs.readFileSync(exportedFilePath, 'utf8'));
    assert.strictEqual(downloadedJson.app, 'mypagefill');
    assert.strictEqual(downloadedJson.schemaVersion, 1);
    assert.strictEqual(downloadedJson.profile.personal.lastName, '既存');
    assert.strictEqual(downloadedJson.profile.address.building, '旧ビル999');
    console.log(`  ✓ export downloaded valid JSON (${suggestedName})`);

    // 2-4. Invalid file import shows error & preserves existing profile
    const invalidFilePath = path.join(tmpDir, 'invalid.json');
    fs.writeFileSync(invalidFilePath, JSON.stringify({ personal: { lastName: '不正' } }), 'utf8');
    await page.setInputFiles('#importFileInput', invalidFilePath);
    await page.waitForTimeout(200);

    const confirmVisibleAfterInvalid = await page.locator('#importConfirmBox').isVisible();
    const errText = await page.locator('#portabilityStatus').textContent();
    assert.strictEqual(confirmVisibleAfterInvalid, false);
    assert.ok(errText.includes('インポートエラー'), `Expected import error, got: ${errText}`);
    assert.strictEqual(await page.inputValue('#p_lastName'), '既存');
    console.log('  ✓ invalid JSON rejected cleanly without modifying profile');

    // 2-5. Valid file import -> Confirmation -> Cancel keeps old data
    const newProfilePayload = {
      app: 'mypagefill',
      schemaVersion: 1,
      exportedAt: '2027-01-01T00:00:00.000Z',
      profile: {
        personal: {
          lastName: '新規',
          firstName: '花子',
          lastNameKana: 'シンキ',
          firstNameKana: 'ハナコ',
          gender: 'female',
          birthYear: '2005',
          birthMonth: '05',
          birthDay: '20'
        },
        address: {
          postalCode1: '150',
          postalCode2: '0001',
          prefecture: '東京都',
          cityAndStreet: '渋谷区神宮前1-1'
          // building intentionally omitted to verify complete replacement!
        },
        contact: {
          email: 'hanako@example.com'
        },
        education: {
          schoolType: 'university',
          graduationYear: '2028',
          graduationMonth: '03',
          graduationStatus: 'expected'
        },
        unknownExtra: 'must-be-dropped'
      }
    };
    const validFilePath = path.join(tmpDir, 'new-profile.json');
    fs.writeFileSync(validFilePath, JSON.stringify(newProfilePayload, null, 2), 'utf8');

    await page.setInputFiles('#importFileInput', validFilePath);
    await page.waitForTimeout(200);

    assert.strictEqual(await page.locator('#importConfirmBox').isVisible(), true);
    const confirmMeta = await page.locator('#importConfirmMeta').textContent();
    assert.ok(confirmMeta.includes('new-profile.json') && confirmMeta.includes('新規 花子'));

    // Cancel first
    await page.click('#cancelImportBtn');
    await page.waitForTimeout(200);
    assert.strictEqual(await page.locator('#importConfirmBox').isVisible(), false);
    assert.strictEqual(await page.inputValue('#p_lastName'), '既存');
    console.log('  ✓ overwrite confirmation cancel preserves existing profile');

    // 2-6. Re-select same file -> Confirm overwrite -> Complete replacement & whitelist verified
    await page.setInputFiles('#importFileInput', validFilePath);
    await page.waitForTimeout(200);
    assert.strictEqual(await page.locator('#importConfirmBox').isVisible(), true);

    await page.click('#confirmImportBtn');
    await page.waitForTimeout(200);

    assert.strictEqual(await page.locator('#importConfirmBox').isVisible(), false);
    assert.strictEqual(await page.inputValue('#p_lastName'), '新規');
    assert.strictEqual(await page.inputValue('#p_firstName'), '花子');
    assert.strictEqual(await page.inputValue('#p_email'), 'hanako@example.com');
    assert.strictEqual(await page.inputValue('#p_building'), '', 'Omitted field must be reset to default (complete replacement)');
    assert.strictEqual(await page.inputValue('#p_graduationYear'), '2028');

    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('user_profile')));
    assert.strictEqual(stored.personal.lastName, '新規');
    assert.strictEqual(stored.address.building, '');
    assert.strictEqual('unknownExtra' in stored, false, 'Unknown keys must be stripped');
    console.log('  ✓ confirmed import completely replaced profile & stripped unknown keys');
  } finally {
    await browser.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

(async () => {
  runUnitTests();
  await runUiTests();
  console.log('\n=== PROFILE IMPORT/EXPORT TESTS ALL PASSED ✅ ===');
})();
