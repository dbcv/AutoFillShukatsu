/**
 * Content Script - 就活フォーム自動入力ルーター & 上部バナーUI
 */

(async () => {
  let adapters = [];
  let storageModule = null;

  /**
   * アダプターモジュールの動的ロード
   */
  async function loadAdapters() {
    if (adapters.length > 0) return adapters;
    try {
      const iwebsModuleUrl = chrome.runtime.getURL('adapters/iwebsAdapter.js');
      const sonarModuleUrl = chrome.runtime.getURL('adapters/sonarAdapter.js');

      const [iwebsMod, sonarMod] = await Promise.all([
        import(iwebsModuleUrl),
        import(sonarModuleUrl)
      ]);

      adapters = [
        new iwebsMod.IwebsAdapter(),
        new sonarMod.SonarAdapter()
      ];
    } catch (err) {
      console.error('[MyPageFill] Failed to load adapters dynamically:', err);
    }
    return adapters;
  }

  /**
   * Storage モジュールのロード
   */
  async function loadStorage() {
    if (storageModule) return storageModule;
    try {
      const storageUrl = chrome.runtime.getURL('common/storage.js');
      storageModule = await import(storageUrl);
    } catch (err) {
      console.error('[MyPageFill] Failed to load storage module:', err);
    }
    return storageModule;
  }

  /**
   * 現在のページに対応するアダプターを取得
   */
  async function getMatchedAdapter() {
    const loadedAdapters = await loadAdapters();
    return loadedAdapters.find(a => a.matches(window.location, document));
  }

  /**
   * MDNテイストの固定上部バナーを挿入
   */
  async function initTopBanner() {
    // 既存バナーが存在する場合はスキップ
    if (document.getElementById('mypagefill-banner-host')) return;

    const matchedAdapter = await getMatchedAdapter();
    if (!matchedAdapter) return;

    // バナーのホスト要素作成
    const hostEl = document.createElement('div');
    hostEl.id = 'mypagefill-banner-host';
    hostEl.style.cssText = 'all: initial; position: fixed; top: 0; left: 0; width: 100%; z-index: 2147483647; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;';

    // Shadow DOM でホスト側CSSの影響を遮断
    const shadow = hostEl.attachShadow({ mode: 'open' });

    // アダプター名に応じたラベル
    const siteName = matchedAdapter.name || '就活';

    // バナースタイル & テンプレート (MDN Web Docs Inspired)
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
        * {
          box-sizing: border-box;
          margin: 0;
          padding: 0;
        }
        .banner-container {
          background-color: #ffffff;
          border-bottom: 1px solid #e2e8f0;
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
          padding: 8px 16px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          animation: slideDown 0.25s cubic-bezier(0.16, 1, 0.3, 1);
          color: #1b1b1f;
        }
        @keyframes slideDown {
          from {
            transform: translateY(-100%);
            opacity: 0;
          }
          to {
            transform: translateY(0);
            opacity: 1;
          }
        }
        .banner-left {
          display: flex;
          align-items: center;
          gap: 10px;
          flex-shrink: 0;
        }
        .logo-badge {
          display: flex;
          align-items: baseline;
          font-size: 14px;
          font-weight: 800;
          letter-spacing: -0.03em;
          color: #1b1b1f;
        }
        .brand-m { font-weight: 900; }
        .brand-slash { color: #0069c2; margin: 0 1px; }
        .brand-cursor {
          color: #0069c2;
          font-weight: 900;
          margin-left: 1px;
          border-bottom: 2px solid #0069c2;
        }
        .site-badge {
          font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
          font-size: 11px;
          font-weight: 600;
          color: #0069c2;
          background-color: #eef6fc;
          border: 1px solid #cce3f7;
          padding: 2px 7px;
          border-radius: 4px;
        }
        .banner-center {
          display: flex;
          align-items: center;
          gap: 8px;
          flex: 1;
          font-size: 12.5px;
          color: #4b5563;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .status-text {
          font-weight: 500;
        }
        .status-text.success {
          color: #057a55;
          font-weight: 600;
        }
        .status-text.error {
          color: #e02424;
          font-weight: 600;
        }
        .banner-right {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-shrink: 0;
        }
        .autofill-btn {
          background-color: #0069c2;
          color: #ffffff;
          border: none;
          padding: 6px 14px;
          border-radius: 6px;
          font-size: 12.5px;
          font-weight: 600;
          cursor: pointer;
          display: flex;
          align-items: center;
          gap: 6px;
          transition: background-color 0.15s ease, transform 0.1s ease;
          box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
        }
        .autofill-btn:hover {
          background-color: #005096;
        }
        .autofill-btn:active {
          background-color: #003a70;
          transform: translateY(1px);
        }
        .autofill-btn:disabled {
          background-color: #94a3b8;
          cursor: not-allowed;
        }
        .close-btn {
          background: transparent;
          border: none;
          color: #6b7280;
          padding: 6px 8px;
          font-size: 14px;
          cursor: pointer;
          border-radius: 4px;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: background-color 0.15s ease, color 0.15s ease;
        }
        .close-btn:hover {
          background-color: #f1f5f9;
          color: #1b1b1f;
        }
      </style>

      <div class="banner-container">
        <div class="banner-left">
          <div class="logo-badge">
            <span class="brand-m">m</span><span class="brand-slash">/</span>fill<span class="brand-cursor">_</span>
          </div>
          <span class="site-badge">${siteName}</span>
        </div>

        <div class="banner-center">
          <span id="bannerStatus" class="status-text"></span>
        </div>

        <div class="banner-right">
          <button id="bannerFillBtn" class="autofill-btn">
            <span>自動入力</span>
          </button>
          <button id="bannerCloseBtn" class="close-btn" title="バナーを閉じる">✕</button>
        </div>
      </div>
    `;

    const fillBtn = shadow.getElementById('bannerFillBtn');
    const closeBtn = shadow.getElementById('bannerCloseBtn');
    const statusEl = shadow.getElementById('bannerStatus');

    // 自動入力ボタンのイベント
    fillBtn.addEventListener('click', async () => {
      fillBtn.disabled = true;
      statusEl.className = 'status-text';
      statusEl.textContent = 'プロフィールを読み込んで自動入力中...';

      try {
        const storage = await loadStorage();
        let profile;
        if (storage && storage.getProfile) {
          profile = await storage.getProfile();
        } else {
          // フォールバック
          profile = await new Promise(resolve => {
            chrome.storage.local.get(['user_profile'], res => resolve(res.user_profile));
          });
        }

        const currentAdapter = await getMatchedAdapter();
        if (!currentAdapter) {
          statusEl.className = 'status-text error';
          statusEl.textContent = '対応する入力フォームが見つかりませんでした。';
          fillBtn.disabled = false;
          return;
        }

        const result = await currentAdapter.fill(profile, document);
        if (result && result.success) {
          statusEl.className = 'status-text success';
          statusEl.textContent = `${result.filledCount || 0} OK`;
        } else {
          statusEl.className = 'status-text error';
          statusEl.textContent = result?.message || '一部の項目の自動入力に失敗しました。';
        }
      } catch (err) {
        console.error('[MyPageFill] Banner autofill error:', err);
        statusEl.className = 'status-text error';
        statusEl.textContent = `エラーが発生しました: ${err.message}`;
      } finally {
        fillBtn.disabled = false;
      }
    });

    // 閉じるボタンのイベント
    closeBtn.addEventListener('click', () => {
      hostEl.remove();
    });

    // DOMに追加
    if (document.body) {
      document.body.appendChild(hostEl);
    } else {
      document.documentElement.appendChild(hostEl);
    }
  }

  // メッセージリスナー（ポップアップからの実行コマンド対応）
  chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.type === 'AUTOFILL_TRIGGER') {
      (async () => {
        try {
          const matchedAdapter = await getMatchedAdapter();

          if (!matchedAdapter) {
            sendResponse({
              success: false,
              message: '対応する就活サイトのフォームが見つかりませんでした。'
            });
            return;
          }

          const result = await matchedAdapter.fill(request.profile, document);
          sendResponse(result);
        } catch (err) {
          console.error('[MyPageFill] Autofill error:', err);
          sendResponse({
            success: false,
            message: `エラーが発生しました: ${err.message}`
          });
        }
      })();
      return true; // 非同期レスポンス
    }

    if (request.type === 'PING') {
      sendResponse({ status: 'ready' });
      return true;
    }
  });

  // ページロード完了時にバナー初期化
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initTopBanner();
    });
  } else {
    initTopBanner();
  }

  // DOMツリーの動的更新（SPA対応）に備えた監視
  const observer = new MutationObserver(() => {
    if (!document.getElementById('mypagefill-banner-host')) {
      initTopBanner();
    }
  });
  if (document.body) {
    observer.observe(document.body, { childList: true });
  } else if (document.documentElement) {
    observer.observe(document.documentElement, { childList: true });
  }

  console.log('[MyPageFill] Content script ready with MDN banner.');
})();
