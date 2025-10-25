export default defineBackground(() => {
  // Handle extension icon click to open sidepanel
  browser.action.onClicked.addListener(async (tab) => {
    if (tab.id) {
      await browser.sidePanel.open({ tabId: tab.id });
    }
  });

  browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type === "sidepanel:open") {
      const tabId = sender.tab?.id;
      if (!tabId) {
        return;
      }
      if (message?.route) {
        browser.sidePanel.setOptions({ tabId, path: `sidepanel.html#${message.route}` });
      }
      browser.sidePanel.open({ tabId }).then(() => {
      sendResponse({ ok: true });
    });

    }
    return true;
  });

  // Set up sidepanel options on install
  browser.runtime.onInstalled.addListener(async () => {
    await browser.sidePanel.setOptions({
      path: 'sidepanel.html',
      enabled: true
    });

    await browser.sidePanel.setPanelBehavior({
      openPanelOnActionClick: true
    });
  });
});
