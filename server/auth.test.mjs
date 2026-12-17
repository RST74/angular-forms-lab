import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { accounts } from './auth.mjs';
import { createApi } from './api.mjs';

test('registration, authentication, session revocation and server-side roles', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'forms-auth-'));
  const profiles = join(dir, 'profiles.json');
  await writeFile(profiles, JSON.stringify({ users: [{ id: '1', name: 'Test' }] }));
  const db = accounts(join(dir, 'accounts.sqlite'));
  const server = await createApi(db, profiles);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(async () => {
    await new Promise((r) => server.close(r));
    db.close();
    await rm(dir, { recursive: true });
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  const post = (path, body, cookie = '') =>
    fetch(base + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', cookie },
      body: JSON.stringify(body),
    });
  const email = 'person@example.com',
    password = 'sample password for testing';
  async function envelope(action, value = password) {
    const { nonce, publicKey } = await (
      await fetch(base + '/auth/challenge?action=' + action)
    ).json();
    const key = await crypto.subtle.importKey(
      'jwk',
      publicKey,
      { name: 'RSA-OAEP', hash: 'SHA-256' },
      false,
      ['encrypt'],
    );
    const cipher = await crypto.subtle.encrypt(
      { name: 'RSA-OAEP' },
      key,
      new TextEncoder().encode(nonce + ':' + value),
    );
    return { email, nonce, ciphertext: Buffer.from(cipher).toString('base64') };
  }
  assert.equal((await fetch(base + '/users')).status, 401);
  assert.equal((await post('/auth/register', { email, password })).status, 400);
  const credentials = await envelope('register');
  const registration = await post('/auth/register', { ...credentials, role: 'admin' });
  assert.equal(registration.status, 201);
  assert.deepEqual(await registration.json(), { email, role: 'user' });
  const header = registration.headers.get('set-cookie');
  assert.match(header, /HttpOnly/);
  const cookie = header.split(';')[0];
  const get = (path) => fetch(base + path, { headers: { cookie } });
  assert.equal((await post('/auth/register', credentials)).status, 400);
  assert.equal((await post('/auth/register', await envelope('register'))).status, 409);
  assert.equal((await get('/users')).status, 403);
  assert.equal((await post('/users', { name: 'test' }, cookie)).status, 403);
  assert.equal((await get('/auth/session')).status, 200);
  assert.equal((await post('/auth/login', await envelope('login', 'wrong password'))).status, 401);
  db.prepare("UPDATE accounts SET role='admin' WHERE email=?").run(email);
  const list = await get('/users');
  assert.equal(list.status, 200);
  assert.equal((await list.json())[0].id, '1');
  assert.equal((await post('/auth/logout', {}, cookie)).status, 200);
  assert.equal((await get('/users')).status, 401);
  const login = await post('/auth/login', await envelope('login'));
  assert.equal(login.status, 200);
  assert.deepEqual(await login.json(), { email, role: 'admin' });
});
