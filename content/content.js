// Content Script (Webページ側で実行されるスクリプト)

console.log("[Content Script] MyPageFill2 injected.");

// ポップアップやバックグラウンドからのメッセージ待機
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "PING") {
    sendResponse({ message: "Content Script と接続成功！" });
  }
  return true;
});
