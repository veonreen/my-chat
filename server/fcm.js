'use strict';
/**
 * Tiny Firebase Cloud Messaging (HTTP v1) sender: no extra library, only Node's crypto + https.
 *  - The service-account JSON (a SECRET) is read from FCM_SA_FILE (mounted read-only into the container, never in the repo).
 *  - Every message is DATA ONLY (no title, no text, no names): the Android app decides what to show.
 *  - FCM_ENDPOINT lets the tests point this at a local mock (http or https).
 */
const fs = require('fs');
const crypto = require('crypto');
const http = require('http');
const https = require('https');

const b64u = (b) => Buffer.from(b).toString('base64url');

function request(urlStr, { method = 'POST', headers = {}, body = '' } = {}, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    const u = new URL(urlStr);
    const lib = u.protocol === 'http:' ? http : https;
    const req = lib.request({ method, hostname: u.hostname, port: u.port || (u.protocol === 'http:' ? 80 : 443), path: u.pathname + u.search, headers: { ...headers, 'Content-Length': Buffer.byteLength(body) }, timeout: timeoutMs }, (res) => {
      const chunks = []; res.on('data', (c) => chunks.push(c));
      res.on('end', () => resolve({ status: res.statusCode, text: Buffer.concat(chunks).toString('utf8') }));
    });
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
    req.end(body);
  });
}

function create({ saFile, endpoint } = {}) {
  let sa = null, loadErr = '';
  try {
    if (saFile && fs.existsSync(saFile)) {
      const j = JSON.parse(fs.readFileSync(saFile, 'utf8'));
      if (j.client_email && j.private_key && j.project_id) sa = { email: j.client_email, key: j.private_key, project: j.project_id, tokenUri: j.token_uri || 'https://oauth2.googleapis.com/token' };
      else loadErr = 'service account file is missing fields';
    }
  } catch (e) { loadErr = 'service account file is not valid JSON'; }
  const base = (endpoint || 'https://fcm.googleapis.com').replace(/\/+$/, '');

  let cached = null, inflight = null;                  // cached = { token, exp }; inflight = the OAuth request in progress (shared)
  function accessToken() {
    if (cached && cached.exp - 60000 > Date.now()) return Promise.resolve(cached.token);
    if (!inflight) inflight = fetchAccessToken().finally(() => { inflight = null; });
    return inflight;
  }
  async function fetchAccessToken() {
    const now = Math.floor(Date.now() / 1000);
    const head = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claim = b64u(JSON.stringify({ iss: sa.email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: sa.tokenUri, iat: now, exp: now + 3600 }));
    const sig = crypto.createSign('RSA-SHA256').update(head + '.' + claim).sign(sa.key).toString('base64url');
    const r = await request(sa.tokenUri, { headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + encodeURIComponent(head + '.' + claim + '.' + sig) });
    let j = {}; try { j = JSON.parse(r.text); } catch (e) { /* ignore */ }
    if (r.status !== 200 || !j.access_token) throw new Error('fcm auth failed (' + r.status + ')');
    cached = { token: j.access_token, exp: Date.now() + (Number(j.expires_in) || 3600) * 1000 };
    return cached.token;
  }

  /** Send one data message. Returns { ok } or { ok:false, dead } (dead = this token is invalid for good: delete it). */
  async function send(token, data, { priority = 'high', ttlSec = 60 } = {}) {
    if (!sa) return { ok: false, dead: false, skipped: true };
    const strData = {}; for (const k of Object.keys(data)) strData[k] = String(data[k]);        // FCM data values must all be strings
    const body = JSON.stringify({ message: { token, data: strData, android: { priority: priority === 'high' ? 'HIGH' : 'NORMAL', ttl: Math.max(0, Math.floor(ttlSec)) + 's' } } });
    try {
      let at = await accessToken();
      let r = await request(`${base}/v1/projects/${encodeURIComponent(sa.project)}/messages:send`, { headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + at }, body });
      if (r.status === 401) { cached = null; at = await accessToken(); r = await request(`${base}/v1/projects/${encodeURIComponent(sa.project)}/messages:send`, { headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + at }, body }); }
      if (r.status >= 200 && r.status < 300) return { ok: true };
      let code = ''; try { const j = JSON.parse(r.text); code = (j.error && ((j.error.details || []).map((d) => d.errorCode).find(Boolean) || j.error.status)) || ''; } catch (e) { /* ignore */ }
      const dead = r.status === 404 || code === 'UNREGISTERED' || code === 'INVALID_ARGUMENT';
      return { ok: false, dead, status: r.status, code };
    } catch (e) { return { ok: false, dead: false, error: String(e.message || e).slice(0, 100) }; }
  }

  return { enabled: () => !!sa, problem: () => loadErr, send };
}

module.exports = { create };
