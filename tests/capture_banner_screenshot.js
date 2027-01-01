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
  await page.setViewportSize({ width: 1024, height: 768 });

  await page.setContent(`
    <!DOCTYPE html>
    <html lang="ja">
    <head>
      <meta charset="UTF-8">
      <title>i-webs Entry Mock</title>
      <style>
        body { font-family: sans-serif; background: #f0f2f5; margin: 0; padding: 60px 40px; }
        .card { background: white; padding: 24px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1); max-width: 600px; margin: 0 auto; }
        h1 { font-size: 20px; color: #333; margin-bottom: 20px; }
        .row { margin-bottom: 15px; }
        label { display: block; font-size: 13px; color: #666; margin-bottom: 5px; }
        input { width: 100%; padding: 8px; border: 1px solid #ccc; border-radius: 4px; box-sizing: border-box; }
      </style>
    </head>
    <body>
      <div class="card">
        <h1>就職活動 エントリーシート入力フォーム</h1>
        <div class="row">
          <label>氏名</label>
          <input type="text" placeholder="例：山田 太郎" />
        </div>
        <div class="row">
          <label>メールアドレス</label>
          <input type="email" placeholder="example@email.com" />
        </div>
      </div>
    </body>
    </html>
  `);

  // バナーのShadow DOMを注入してレンダリング
  await page.evaluate(() => {
    const hostEl = document.createElement('div');
    hostEl.id = 'mypagefill-banner-host';
    hostEl.style.cssText = 'all: initial; position: fixed; top: 0; left: 0; width: 100%; z-index: 2147483647; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;';
    const shadow = hostEl.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <style>
        :host {
          all: initial;
          display: block;
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
          font-size: 13px;
          line-height: 1.4;
          box-sizing: border-box;
        }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        .banner-container {
          background-color: #ffffff;
          border-bottom: 1px solid #e2e8f0;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
          padding: 8px 20px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          color: #1b1b1f;
        }
        .banner-left { display: flex; align-items: baseline; gap: 10px; flex-shrink: 0; }
        .logo-badge { font-size: 15px; font-weight: 800; color: #1b1b1f; }
        .brand-slash { color: #0069c2; margin: 0 1px; }
        .brand-cursor { color: #0069c2; border-bottom: 2px solid #0069c2; }
        .site-badge {
          font-family: monospace;
          font-size: 11px;
          font-weight: 600;
          color: #0069c2;
          background-color: #eef6fc;
          border: 1px solid #cce3f7;
          padding: 2px 7px;
          border-radius: 4px;
        }
        .banner-center { flex: 1; font-size: 13px; color: #4b5563; font-weight: 500; }
        .banner-right { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
        .autofill-btn {
          background-color: #0069c2;
          color: #ffffff;
          border: none;
          padding: 7px 16px;
          border-radius: 6px;
          font-size: 13px;
          font-weight: 600;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 6px;
          box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
        }
        .close-btn {
          background: transparent;
          border: none;
          color: #6b7280;
          padding: 6px 8px;
          font-size: 14px;
          cursor: pointer;
          border-radius: 4px;
        }
      </style>
      <div class="banner-container">
        <div class="banner-left">
          <div class="logo-badge">m<span class="brand-slash">/</span>fill<span class="brand-cursor">_</span></div>
          <span class="site-badge">i-webs フォーム</span>
        </div>
        <div class="banner-center">
          エントリーシートの入力フォームを検知しました。登録プロフィールを一括自動入力できます。
        </div>
        <div class="banner-right">
          <button id="bannerFillBtn" class="autofill-btn">⚡ 自動入力する</button>
          <button id="bannerCloseBtn" class="close-btn">✕</button>
        </div>
      </div>
    `;
    document.body.appendChild(hostEl);
  });

  await page.screenshot({ path: path.resolve(__dirname, 'mock_page_banner.png') });
  console.log('Saved mock_page_banner.png');

  await browser.close();
})();
