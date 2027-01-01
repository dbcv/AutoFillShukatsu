import http from 'http';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { chromium } from 'playwright';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');

const server = http.createServer((req, res) => {
  let filePath = path.join(rootDir, req.url === '/' ? 'popup/popup.html' : req.url);
  const ext = path.extname(filePath);
  const contentTypes = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.css': 'text/css',
    '.json': 'application/json'
  };

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404);
      res.end('Not Found');
    } else {
      res.writeHead(200, { 'Content-Type': contentTypes[ext] || 'text/plain' });
      res.end(content);
    }
  });
});

server.listen(0, async () => {
  const port = server.address().port;
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  await page.goto(`http://localhost:${port}/popup/popup.html`);
  await page.click('#tabProfileBtn');

  // Fill profile with site-specific custom education fields
  await page.evaluate(() => {
    document.getElementById('p_lastName').value = '佐藤';
    document.getElementById('p_firstName').value = '健太';
    document.getElementById('p_lastNameKana').value = 'サトウ';
    document.getElementById('p_firstNameKana').value = 'ケンタ';
    document.getElementById('p_birthYear').value = '2004';
    document.getElementById('p_birthMonth').value = '04';
    document.getElementById('p_birthDay').value = '15';
    document.getElementById('p_postalCode1').value = '100';
    document.getElementById('p_postalCode2').value = '0001';
    document.getElementById('p_prefecture').value = '東京都';
    document.getElementById('p_cityAndStreet').value = '千代田区千代田1-1';
    document.getElementById('p_email').value = 'sato@example.com';
    document.getElementById('p_mobile1').value = '090';
    document.getElementById('p_mobile2').value = '1234';
    document.getElementById('p_mobile3').value = '5678';
    
    // Common school
    document.getElementById('p_schoolName').value = '北海道教育大学';
    document.getElementById('p_schoolInitial').value = 'ホ';

    // i-webs custom
    document.getElementById('p_iwebs_schoolName').value = '北海道教育大学';
    document.getElementById('p_iwebs_schoolInitial').value = 'ホ';
    document.getElementById('p_iwebs_facultyName').value = '教育学部';
    document.getElementById('p_iwebs_departmentName').value = '学校教育専攻';

    // SONAR custom
    document.getElementById('p_sonar_schoolTypeCategory').value = '4'; // 国立大学院
    document.getElementById('p_sonar_schoolName').value = '北海道教育大学大学院';
    document.getElementById('p_sonar_schoolInitial').value = 'ホ';
    document.getElementById('p_sonar_facultyName').value = '教育学研究科';
    document.getElementById('p_sonar_departmentName').value = '教員養成専攻';
    document.getElementById('p_sonar_keitoName').value = '教育/教員養成';
  });

  console.log('1. Submitting profile form...');
  await page.click('#saveProfileBtn');
  await page.waitForTimeout(500);

  const status = await page.evaluate(() => document.getElementById('saveStatus').textContent);
  console.log('2. Save Status:', status);

  // Check saved in storage
  const storageData = await page.evaluate(() => JSON.parse(localStorage.getItem('user_profile') || '{}'));
  console.log('3. Stored iwebs:', storageData.education?.iwebs);
  console.log('3. Stored sonar:', storageData.education?.sonar);

  // Reload page to verify restoration
  console.log('4. Reloading page to verify restore into form inputs...');
  await page.reload();
  await page.click('#tabProfileBtn');
  await page.waitForTimeout(300);

  const restored = await page.evaluate(() => ({
    lastName: document.getElementById('p_lastName')?.value,
    iwebsSchool: document.getElementById('p_iwebs_schoolName')?.value,
    iwebsFaculty: document.getElementById('p_iwebs_facultyName')?.value,
    sonarCategory: document.getElementById('p_sonar_schoolTypeCategory')?.value,
    sonarSchool: document.getElementById('p_sonar_schoolName')?.value,
    sonarFaculty: document.getElementById('p_sonar_facultyName')?.value,
    sonarKeito: document.getElementById('p_sonar_keitoName')?.value
  }));

  console.log('5. Restored in Form:', restored);

  if (
    restored.lastName !== '佐藤' ||
    restored.iwebsSchool !== '北海道教育大学' ||
    restored.iwebsFaculty !== '教育学部' ||
    restored.sonarCategory !== '4' ||
    restored.sonarSchool !== '北海道教育大学大学院' ||
    restored.sonarFaculty !== '教育学研究科' ||
    restored.sonarKeito !== '教育/教員養成'
  ) {
    throw new Error('Verification of saved/restored custom education fields failed!');
  }

  console.log('=== POPUP PROFILE SAVE & RESTORE TESTS ALL PASSED! ✅ ===');
  await browser.close();
  server.close();
  process.exit(0);
});
