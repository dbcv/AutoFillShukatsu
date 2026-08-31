// Background Service Worker (Manifest V3)

chrome.runtime.onInstalled.addListener((details) => {
  console.log("[Background] Extension installed/updated:", details.reason);
});

// ポップアップやコンテンツスクリプトからのメッセージ受信例
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log("[Background] Received message:", message, "from:", sender);
  
  if (message.type === "GET_STATUS") {
    sendResponse({ status: "active" });
  }
  return true; // 非同期レスポンスが必要な場合は true を返す
});
