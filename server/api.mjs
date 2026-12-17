import { homedir } from 'node:os';
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { JSONFilePreset } from 'lowdb/node';
import { createApp } from 'json-server/lib/app.js';
import { accounts, authentication, cookie } from './auth.mjs';

async function readJson(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json')
    throw Object.assign(Error(), { status: 415 });
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 4096) throw Object.assign(Error(), { status: 413 });
    chunks.push(chunk);
  }
  try {
    const data = JSON.parse(Buffer.concat(chunks).toString());
    if (!data || typeof data !== 'object') throw Error();
    return data;
  } catch {
    throw Object.assign(Error(), { status: 400 });
  }
}

export async function createApi(db, profilesFile, secure = false) {
  const auth = authentication(db);
  const profiles = createApp(await JSONFilePreset(profilesFile, { users: [] }));
  return createServer(async (req, res) => {
    const send = (status, body) => {
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(body));
    };
    try {
      const url = new URL(req.url, 'http://localhost');
      const path = url.pathname;
      const id = req.headers.cookie?.match(/(?:^|;\s*)forms_session=([a-f0-9]{64})(?:;|$)/)?.[1];
      if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host)
        return send(403, {});
      if (path === '/auth/challenge' && req.method === 'GET')
        return send(200, auth.challenge(url.searchParams.get('action')));
      if (path === '/auth/session' && req.method === 'GET') return send(200, auth.current(id));
      if (path === '/auth/logout' && req.method === 'POST') {
        auth.logout(id);
        res.setHeader('Set-Cookie', cookie('', secure));
        return send(200, {});
      }
      if (['/auth/register', '/auth/login'].includes(path) && req.method === 'POST') {
        const result = await auth.signIn(path.slice(6), await readJson(req));
        auth.logout(id);
        res.setHeader('Set-Cookie', cookie(result.id, secure));
        return send(path.endsWith('/register') ? 201 : 200, result.account);
      }
      if (/^\/users(?:\/[\w-]+)?$/.test(path)) {
        const account = auth.current(id);
        if (!account) return send(401, {});
        if (account.role !== 'admin') return send(403, {});
        res.setHeader('Cache-Control', 'no-store');
        return await profiles.handler(req, res);
      }
      send(404, {});
    } catch (error) {
      if (!res.headersSent)
        send(error.status ?? 500, { message: error.status ? error.message : 'Ошибка сервера' });
    }
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const file = resolve(homedir(), '.angular-forms-lab', 'accounts.sqlite');
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const db = accounts(file);
  if (process.argv[2] === 'grant-admin') {
    const email = process.argv[3]?.trim().toLowerCase();
    if (
      !email ||
      !db.prepare("UPDATE accounts SET role='admin' WHERE email=?").run(email).changes
    ) {
      console.error('Укажите email зарегистрированного аккаунта');
      process.exitCode = 1;
    } else console.log('Роль администратора назначена');
    db.close();
  } else {
    const server = await createApi(db, 'db.json', process.env.NODE_ENV === 'production');
    server.listen(3000, 'localhost', () => console.log('API: http://localhost:3000'));
  }
}
