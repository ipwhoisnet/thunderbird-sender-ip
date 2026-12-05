'use strict';

// Optional: when "check every message" is on, mark the toolbar button of a message whose sender IP is on the blacklist.
// Off by default, so nothing is sent unless the user opens the popup.

const listedCache = new Map();

async function checkDisplayed(tab, message) {
  const opts = await messenger.storage.local.get({ autoCheck: false, apiKey: '' });
  if (!opts.autoCheck || !message) return;
  try {
    const full = await messenger.messages.getFull(message.id);
    const { sender } = IPW.senderFromHeaders(full.headers || {});
    if (!sender) return messenger.messageDisplayAction.setBadgeText({ tabId: tab.id, text: '' });
    let listed = listedCache.get(sender.ip);
    if (listed === undefined) {
      const host = await IPW.lookup(sender.ip, opts.apiKey, messenger.runtime.getManifest().version);
      listed = !!(host.blacklist && host.blacklist.listed);
      if (listedCache.size > 300) listedCache.delete(listedCache.keys().next().value);
      listedCache.set(sender.ip, listed);
    }
    await messenger.messageDisplayAction.setBadgeText({ tabId: tab.id, text: listed ? '!' : '' });
    if (listed) await messenger.messageDisplayAction.setBadgeBackgroundColor({ tabId: tab.id, color: '#c12525' });
  } catch (e) {
    await messenger.messageDisplayAction.setBadgeText({ tabId: tab.id, text: '' });
  }
}

if (messenger.messageDisplay.onMessagesDisplayed) {
  messenger.messageDisplay.onMessagesDisplayed.addListener((tab, list) => {
    const messages = Array.isArray(list) ? list : (list && list.messages) || [];
    if (messages.length === 1) checkDisplayed(tab, messages[0]);
  });
} else {
  messenger.messageDisplay.onMessageDisplayed.addListener(checkDisplayed);
}
