document.addEventListener("DOMContentLoaded", () => {
  const actionBtn = document.getElementById("actionBtn");
  const resultMsg = document.getElementById("resultMsg");

  actionBtn.addEventListener("click", async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab?.id) {
        resultMsg.textContent = "アクティブなタブが見つかりません";
        return;
      }

      // コンテンツスクリプトへメッセージ送信
      chrome.tabs.sendMessage(
        tab.id,
        { type: "PING" },
        (response) => {
          if (chrome.runtime.lastError) {
            resultMsg.textContent = "このページでは実行できません";
            return;
          }
          resultMsg.textContent = response?.message || "応答を受信しました";
        }
      );
    } catch (err) {
      console.error(err);
      resultMsg.textContent = "エラーが発生しました";
    }
  });
});
