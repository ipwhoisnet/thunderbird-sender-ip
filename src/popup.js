'use strict';

const main = document.getElementById('main');

function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') e.className = v;
    else e.setAttribute(k, v);
  }
  for (const k of kids) if (k !== null && k !== undefined && k !== '') e.append(k);
  return e;
}

function row(k, v) {
  return v ? el('div', { class: 'kv-row' }, el('div', { class: 'kv-k' }, k), el('div', { class: 'kv-v' }, v)) : null;
}

function link(href, text) {
  return el('a', { href, target: '_blank', rel: 'noopener' }, text);
}

function block(...kids) {
  return el('section', { class: 'blk' }, ...kids);
}

function message(title, text) {
  main.replaceChildren(block(el('p', { class: 'kv-title' }, title), el('p', { class: 'muted' }, text)));
}

function render(sender, source, path, host, error) {
  const s = (host && host.server) || {};
  const tags = el('div', { class: 'tags' });
  if (host && host.blacklist && typeof host.blacklist.listed === 'boolean') {
    tags.append(host.blacklist.listed
      ? el('span', { class: 'tag tag-bad' }, 'On the IPWHOIS.net blacklist')
      : el('span', { class: 'tag tag-good' }, 'Not blacklisted'));
  }
  const sec = s.security || {};
  if (sec.is_vpn) tags.append(el('span', { class: 'tag tag-warn' }, 'VPN'));
  if (sec.is_proxy) tags.append(el('span', { class: 'tag tag-warn' }, 'Proxy'));
  if (sec.is_tor) tags.append(el('span', { class: 'tag tag-warn' }, 'Tor'));
  if (s.type) tags.append(el('span', { class: 'tag' }, s.type === 'isp' ? 'ISP' : s.type.charAt(0).toUpperCase() + s.type.slice(1)));

  const kv = el('div', { class: 'kv' },
    row('Country', s.country),
    row('Region', s.region && s.region !== s.country && s.region !== s.city ? s.region : ''),
    row('City', s.city),
    row('Network', [s.isp, s.asn ? 'AS' + s.asn : ''].filter(Boolean).join(' · ')),
    row('Organization', s.organization && s.organization !== s.isp ? s.organization : ''),
    row('Host name', sender.host),
  );
  const first = block(
    el('p', { class: 'kv-title' }, source === 'received' ? 'Sent from' : 'Sender device (' + source + ')'),
    el('p', { class: 'host mono' }, sender.ip),
    tags.childElementCount ? tags : null,
    error ? el('p', { class: 'muted' }, error) : kv,
    link(IPW.reportUrl(sender.ip), 'Full report on ipwhois.net'),
  );
  first.lastChild.className = 'btn';
  const parts = [first];
  if (path.length > 1) {
    const list = el('ol', { class: 'path' });
    for (const h of path) list.append(el('li', {}, el('span', { class: 'h' }, h.host || 'unnamed'), link(IPW.reportUrl(h.ip), h.ip)));
    parts.push(block(el('p', { class: 'kv-title' }, 'Path, first server first'), list));
  }
  main.replaceChildren(...parts);
}

async function start() {
  document.getElementById('opts').addEventListener('click', (e) => {
    e.preventDefault();
    messenger.runtime.openOptionsPage();
    window.close();
  });
  const [tab] = await messenger.tabs.query({ active: true, currentWindow: true });
  let msg = null;
  if (messenger.messageDisplay.getDisplayedMessages) {
    const list = await messenger.messageDisplay.getDisplayedMessages(tab.id);
    const messages = Array.isArray(list) ? list : (list && list.messages) || [];
    msg = messages.length === 1 ? messages[0] : null;
  } else {
    msg = await messenger.messageDisplay.getDisplayedMessage(tab.id);
  }
  if (!msg) return message('Sent from', 'Open one message to see where it came from.');
  const full = await messenger.messages.getFull(msg.id);
  const { sender, source, path } = IPW.senderFromHeaders(full.headers || {});
  if (!sender) {
    return message('Sent from', 'This message has no public sender address in its headers. Messages sent inside one mail server, or by services that hide it, look like this.');
  }
  document.getElementById('ip').textContent = sender.ip;
  const { apiKey } = await messenger.storage.local.get({ apiKey: '' });
  let host = null;
  let error = '';
  try {
    host = await IPW.lookup(sender.ip, apiKey, messenger.runtime.getManifest().version);
  } catch (e) {
    error = e.message;
  }
  render(sender, source, path, host, error);
}

start().catch((e) => message('Sent from', e && e.message ? e.message : 'Something went wrong.'));
