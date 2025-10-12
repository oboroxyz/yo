export default defineBackground(() => {
  // (browser.action ?? browser.browserAction).onClicked.addListener(
  //   async (tab) => {
  //     if (tab.id) {
  //       await browser.tabs.sendMessage(tab.id, { type: "TOGGLE_CONTENT_UI" });
  //     }
  //   },
  // );

  browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type !== "sidepanel:open") {
      return;
    }
    const tabId = sender.tab?.id;
    if (!tabId) {
      return;
    }

    void browser.sidePanel.open({ tabId }).then(() => {
      sendResponse({ ok: true });
    });
    return true;
  });

  // Set up sidepanel options on install
  browser.runtime.onInstalled.addListener(async () => {
    await browser.sidePanel.setOptions({
      path: "sidepanel.html",
      enabled: true,
    });
  });
});
