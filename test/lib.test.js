'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const IPW = require('../src/lib.js');

const gmail = {
  received: [
    'from mx.example.org (mx.example.org [10.0.0.5]) by inbox.example.org with LMTP; Fri, 5 Dec 2026 10:00:03 +0100',
    'from mail-wr1-f54.google.com (mail-wr1-f54.google.com [209.85.221.54]) by mx.example.org (Postfix) with ESMTPS id 4ABC; Fri, 5 Dec 2026 10:00:02 +0100',
    'by mail-wr1-f54.google.com with SMTP id abc; Fri, 05 Dec 2026 01:00:01 -0800',
  ],
};

const fromHome = {
  received: [
    'from mx1.example.net (mx1.example.net [2a01:4f8:1c17:48b6::1]) by imap.example.net; Fri, 5 Dec 2026 10:00:03 +0100',
    'from smtp.provider.hr (smtp.provider.hr [195.29.150.10]) by mx1.example.net (Postfix) with ESMTPS; Fri, 5 Dec 2026 10:00:02 +0100',
    'from [192.168.1.20] (unknown [93.142.10.77]) (Authenticated sender: ana) by smtp.provider.hr (Postfix) with ESMTPSA; Fri, 5 Dec 2026 10:00:01 +0100',
  ],
};

test('sender is the bottom public hop', () => {
  assert.equal(IPW.senderFromHeaders(gmail).sender.ip, '209.85.221.54');
  assert.equal(IPW.senderFromHeaders(gmail).sender.host, 'mail-wr1-f54.google.com');
  const r = IPW.senderFromHeaders(fromHome);
  assert.equal(r.sender.ip, '93.142.10.77');
  assert.deepEqual(r.path.map((h) => h.ip), ['93.142.10.77', '195.29.150.10', '2a01:4f8:1c17:48b6::1']);
});

test('IPv6 forms and originating header', () => {
  assert.equal(IPW.parseOne('from host.example (host.example [IPv6:2a00:1450:4864:20::22f]) by mx').ip, '2a00:1450:4864:20::22f');
  assert.equal(IPW.parseOne('from relay ([::ffff:203.0.114.9]) by mx').ip, '203.0.114.9');
  const r = IPW.senderFromHeaders({ received: ['from localhost (localhost [127.0.0.1]) by mx'], 'x-originating-ip': ['[81.2.69.142]'] });
  assert.equal(r.sender.ip, '81.2.69.142');
  assert.equal(r.source, 'x-originating-ip');
  assert.equal(IPW.senderFromHeaders({}).sender, null);
});

test('private addresses are never treated as public', () => {
  for (const ip of ['10.1.1.1', '192.168.0.1', '127.0.0.1', '100.64.0.1', '::1', 'fe80::1', 'fd12::1', '2001:db8::5']) {
    assert.equal(IPW.isPublic(ip), false, ip);
  }
  for (const ip of ['8.8.8.8', '2a00:1450::1']) assert.equal(IPW.isPublic(ip), true, ip);
});
