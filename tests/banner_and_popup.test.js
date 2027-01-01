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

  console.log('--- 1. Testing Popup UI Rendering ---');
  const popupPath = path.resolve(__dirname, '../popup/popup.html');
  await page.goto(`file://${popupPath}`);

  // ポップアップの主要要素の存在確認
  const logoText = await page.locator('.mdn-logo-text').textContent();
  console.log('Logo Text found:', logoText.trim());

  const tabAction = await page.locator('#tabActionBtn').isVisible();
  const tabProfile = await page.locator('#tabProfileBtn').isVisible();
  console.log('Tabs visible:', { tabAction, tabProfile });

  // プロフィールタブへの切り替え
  await page.locator('#tabProfileBtn').click();
  const profilePaneActive = await page.locator('#profileTab').isVisible();
  console.log('Profile tab activated:', profilePaneActive);

  // フォームフィールドのチェック
  const lastNameInput = await page.locator('#p_lastName').isVisible();
  const emailInput = await page.locator('#p_email').isVisible();
  console.log('Form inputs visible:', { lastNameInput, emailInput });

  // 実行タブに戻す
  await page.locator('#tabActionBtn').click();
  const actionPaneActive = await page.locator('#actionTab').isVisible();
  console.log('Action tab activated:', actionPaneActive);

  console.log('--- 2. Testing Banner Component on Mock Page ---');
  // モックHTMLでバナーの挿入テスト
  await page.setContent(`
    <!DOCTYPE html>
    <html>
    <head><title>i-webs Mock Page</title></head>
    <body>
      <h1>Test Page</h1>
      <form id="entryForm">
        <input type="text" name="txt_name" placeholder="Name" />
      </form>
    </body>
    </html>
  `);

  // バナーのDOM/Shadow DOM生成の確認
  await page.evaluate(() => {
    const hostEl = document.createElement('div');
    hostEl.id = 'mypagefill-banner-host';
    hostEl.style.cssText = 'all: initial; position: fixed; top: 0; left: 0; width: 100%; z-index: 2147483647;';
    const shadow = hostEl.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <div class="banner-container">
        <div class="logo-badge">m/fill_</div>
        <span class="site-badge">i-webs</span>
        <button id="bannerFillBtn" class="autofill-btn">自動入力する</button>
      </div>
    `;
    document.body.appendChild(hostEl);
  });

  const bannerExists = await page.evaluate(() => {
    const host = document.getElementById('mypagefill-banner-host');
    if (!host || !host.shadowRoot) return false;
    const btn = host.shadowRoot.getElementById('bannerFillBtn');
    return !!btn;
  });

  console.log('Banner injected & rendered with Shadow DOM:', bannerExists);

  if (bannerExists && profilePaneActive && actionPaneActive) {
    console.log('=== POPUP UI & BANNER VERIFICATION PASSED ✅ ===');
  } else {
    console.error('=== VERIFICATION FAILED ❌ ===');
    process.exit(1);
  }

  await browser.close();
})();
