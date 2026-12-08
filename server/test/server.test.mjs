// Isolated integration check for the Clipvault server.
// Starts the real server on a loopback port with a throwaway data directory.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const serverFile = path.join(dir, '..', 'server.js');
let child;
let base;
let dataDir;

const freePort = () => new Promise((resolve, reject) => {
  const probe = net.createServer();
  probe.once('error', reject);
  probe.listen(0, '127.0.0.1', () => {
    const { port } = probe.address();
    probe.close(() => resolve(port));
  });
});

before(async () => {
  dataDir = mkdtempSync(path.join(tmpdir(), 'clipvault-test-'));
  const port = await freePort();
  child = spawn(process.execPath, [serverFile], {
    env: { ...process.env, PORT: String(port), DATA_DIR: dataDir, ALLOWED_HOSTS: '127.0.0.1' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  base = await new Promise((resolve, reject) => {
    let out = '';
    const timer = setTimeout(() => reject(new Error(`server did not start: ${out}`)), 15000);
    const onData = (chunk) => {
      out += chunk;
      if (out.includes(`listening on :${port}`)) {
        clearTimeout(timer);
        resolve(`http://127.0.0.1:${port}`);
      }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.once('exit', (code) => { clearTimeout(timer); reject(new Error(`server exited ${code}: ${out}`)); });
  });
});

after(() => {
  if (child && !child.killed) child.kill('SIGTERM');
  if (dataDir) rmSync(dataDir, { recursive: true, force: true });
});

const api = (p, init = {}) => fetch(base + p, init);
const jsonHeaders = { 'Content-Type': 'application/json', 'X-Clipvault': '1', 'X-Device': 'Test%20laptop' };

test('health and the app shell are served with hardening headers', async () => {
  const health = await api('/healthz');
  assert.equal(health.status, 200);
  assert.equal(await health.text(), 'ok');

  const page = await api('/');
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-type'), /^text\/html/);
  assert.equal(page.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(page.headers.get('x-frame-options'), 'DENY');
  assert.match(page.headers.get('content-security-policy'), /default-src 'self'/);
  assert.match(await page.text(), /Clipvault/i);
});

test('state-changing calls without the CSRF header are refused', async () => {
  const r = await api('/api/clips', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: 'no header' }),
  });
  assert.equal(r.status, 403);
});

test('a text clip is stored, listed, pinned and deleted', async () => {
  const created = await api('/api/clips', {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({ text: 'first synthetic clipboard entry' }),
  });
  assert.equal(created.status, 201);
  const clip = await created.json();
  assert.equal(clip.kind, 'text');
  assert.equal(clip.device, 'Test laptop');
  assert.equal(clip.text, 'first synthetic clipboard entry');
  assert.ok(clip.id);
  assert.ok(clip.expires_at > Date.now());

  const listed = await (await api('/api/clips')).json();
  assert.equal(listed.clips.length, 1);
  assert.deepEqual(listed.devices, []);

  const pinned = await (await api(`/api/clips/${clip.id}`, {
    method: 'PATCH',
    headers: jsonHeaders,
    body: JSON.stringify({ pinned: true }),
  })).json();
  assert.equal(pinned.pinned, true);
  assert.equal(pinned.expires_at, null);

  const removed = await api(`/api/clips/${clip.id}`, { method: 'DELETE', headers: jsonHeaders });
  assert.equal(removed.status, 200);
  const empty = await (await api('/api/clips')).json();
  assert.equal(empty.clips.length, 0);
});

test('the vault only ever stores ciphertext supplied by the browser', async () => {
  const salt = Buffer.alloc(16, 7).toString('base64');
  const checkIv = Buffer.alloc(12, 1).toString('base64');
  const checkCt = Buffer.alloc(32, 2).toString('base64');
  const setup = await api('/api/vault/setup', {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({ salt, iterations: 600000, check_iv: checkIv, check_ct: checkCt }),
  });
  assert.equal(setup.status, 201);

  const entryId = 'demo-entry-001';
  const iv = Buffer.alloc(12, 3).toString('base64');
  const ct = Buffer.from('this payload is already sealed by the browser').toString('base64');
  const put = await api(`/api/vault/entries/${entryId}`, {
    method: 'PUT',
    headers: jsonHeaders,
    body: JSON.stringify({ iv, ct }),
  });
  assert.equal(put.status, 200);

  const vault = await (await api('/api/vault')).json();
  assert.equal(vault.meta.iterations, 600000);
  assert.equal(vault.entries.length, 1);
  assert.equal(vault.entries[0].id, entryId);
  assert.equal(vault.entries[0].iv, iv);
  assert.equal(vault.entries[0].ct, ct);
  assert.doesNotMatch(JSON.stringify(vault), /already sealed by the browser/);

  assert.equal((await api('/api/vault/setup', {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify({ salt, iterations: 600000, check_iv: checkIv, check_ct: checkCt }),
  })).status, 409);
});
