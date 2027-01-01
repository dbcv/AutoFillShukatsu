import { chromium } from 'playwright';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

(async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--allow-file-access-from-files', '--disable-web-security']
  });
  const page = await browser.newPage();
  await page.setViewportSize({ width: 460, height: 620 });

  const popupPath = path.resolve(__dirname, '../popup/popup.html');
  await page.goto(`file://${popupPath}`);

  // Action tab screenshot
  await page.screenshot({ path: path.resolve(__dirname, 'popup_action_tab.png') });
  console.log('Saved popup_action_tab.png');

  // Profile tab screenshot
  await page.locator('#tabProfileBtn').click();
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.resolve(__dirname, 'popup_profile_tab.png') });
  console.log('Saved popup_profile_tab.png');

  await browser.close();
})();
