'use strict';

var IPW = (function () {
  const ENDPOINT = 'https://ipwhois.net/api/ext/v1/lookup.php';

  const V4 = /^(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
  const V6 = /^[0-9a-f:.]+$/i;

  function isIpv4(s) { return V4.test(s); }

  function isIpv6(s) {
    if (!V6.test(s) || s.indexOf(':') < 0) return false;
    if ((s.match(/::/g) || []).length > 1) return false;
    let x = s;
    if (x.indexOf('.') >= 0) {
      const tail = x.slice(x.lastIndexOf(':') + 1);
      if (!isIpv4(tail)) return false;
      x = x.slice(0, x.lastIndexOf(':') + 1) + '0:0';
    }
    const parts = x.split('::');
    const groups = (p) => (p === '' ? [] : p.split(':'));
    const head = groups(parts[0]);
    const back = parts.length === 2 ? groups(parts[1]) : [];
    if (head.concat(back).some((g) => g.length < 1 || g.length > 4)) return false;
    return parts.length === 2 ? head.length + back.length <= 7 : head.length === 8;
  }

  function v4ToInt(ip) { return ip.split('.').reduce((n, o) => n * 256 + Number(o), 0); }

  const V4_PRIVATE = [
    ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8],
    ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24],
    ['192.168.0.0', 16], ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24],
    ['224.0.0.0', 3],
  ].map(([b, bits]) => [v4ToInt(b), bits]);

  /** True for addresses that mean something on the public internet. Others are never sent. */
  function isPublic(ip) {
    if (isIpv4(ip)) {
      const n = v4ToInt(ip);
      return !V4_PRIVATE.some(([b, bits]) => Math.floor(n / 2 ** (32 - bits)) === Math.floor(b / 2 ** (32 - bits)));
    }
    if (isIpv6(ip)) {
      const x = ip.toLowerCase();
      if (x === '::' || x === '::1') return false;
      if (/^::ffff:/.test(x)) return isPublic(x.slice(7));
      if (/^f[cd]/.test(x) || /^fe[89ab]/.test(x) || /^ff/.test(x)) return false;
      if (/^2001:0?db8:/.test(x)) return false;
      return /^[23]/.test(x);
    }
    return false;
  }

  function normalise(ip) {
    let x = String(ip || '').trim().replace(/^ipv6:/i, '').toLowerCase();
    if (/^::ffff:\d/.test(x) && isIpv4(x.slice(7))) x = x.slice(7);
    return isIpv4(x) || isIpv6(x) ? x : '';
  }

  /** The "from" part of one Received header: host name and the IP address the receiving server saw. */
  function parseOne(raw) {
    const text = String(raw || '').replace(/\s+/g, ' ').trim();
    const m = /^from\s+(.*?)(?:\s+by\s+|;|$)/i.exec(text);
    if (!m) return null;
    const from = m[1];
    let ip = '';
    const inBrackets = from.match(/\[([0-9a-f:.]+|ipv6:[0-9a-f:.]+)\]/gi) || [];
    for (const b of inBrackets.reverse()) {
      ip = normalise(b.slice(1, -1));
      if (ip) break;
    }
    if (!ip) {
      const inParens = from.match(/\(\s*([0-9a-f:.]{7,})\s*\)/i);
      if (inParens) ip = normalise(inParens[1]);
    }
    if (!ip) {
      const bare = from.split(/[\s()[\]]+/).map(normalise).filter(Boolean);
      if (bare.length) ip = bare[0];
    }
    const host = (from.split(/\s+/)[0] || '').replace(/^\[|\]$/g, '');
    return { host: normalise(host) ? '' : host, ip };
  }

  /**
   * Reads the Received chain. Headers are newest first, so the bottom one with a public address is
   * the server or computer that handed the message to the mail system: that is the sender we show.
   */
  function senderFromHeaders(headers) {
    const received = (headers && headers.received) || [];
    const hops = received.map(parseOne).filter((h) => h && h.ip);
    const publicHops = hops.filter((h) => isPublic(h.ip));
    let sender = publicHops.length ? publicHops[publicHops.length - 1] : null;
    let source = sender ? 'received' : '';
    for (const k of ['x-originating-ip', 'x-sender-ip', 'x-client-ip']) {
      const v = headers && headers[k] && headers[k][0];
      const ip = v ? normalise(String(v).replace(/[[\]\s]/g, '')) : '';
      if (ip && isPublic(ip)) {
        if (!sender) { sender = { host: '', ip }; source = k; }
        break;
      }
    }
    const seen = new Set();
    const path = publicHops.slice().reverse().filter((h) => (seen.has(h.ip) ? false : seen.add(h.ip)));
    return { sender, source, path };
  }

  function reportUrl(ip) {
    return (isIpv4(ip) ? 'https://ipwhois.net/ipv4/' : 'https://ipwhois.net/ipv6/') + ip;
  }

  async function lookup(ip, apiKey, version) {
    const headers = { 'X-Lookup-Host': ip, 'User-Agent': 'IPWHOIS.net Thunderbird add-on/' + (version || '1') };
    if (apiKey) headers['X-API-Key'] = apiKey;
    let res, body;
    try {
      res = await fetch(ENDPOINT, { headers, signal: AbortSignal.timeout(8000) });
      body = await res.json().catch(() => null);
    } catch (e) {
      throw new Error(e && e.name === 'TimeoutError' ? 'The lookup timed out.' : 'Could not reach ipwhois.net.');
    }
    if (res.status === 429) throw new Error('The free daily lookups are used up. They reset tomorrow, or add an API key in the add-on options.');
    if (!res.ok || !body || !body.success || !body.host) {
      throw new Error((body && body.error && body.error.message) || 'The lookup service did not answer.');
    }
    if (body.host.error) throw new Error(body.host.error.message);
    return body.host;
  }

  return { isPublic, isIpv4, isIpv6, parseOne, senderFromHeaders, reportUrl, lookup, ENDPOINT };
})();

if (typeof module !== 'undefined') module.exports = IPW;
