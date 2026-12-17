import { DatabaseSync } from 'node:sqlite';
import {
  constants,
  generateKeyPairSync,
  privateDecrypt,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const hashPassword = (password, salt) =>
  derive(password, salt, 64, { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });
const lifetime = 8 * 60 * 60;
const fail = (status, message) => Object.assign(new Error(message), { status });

export function accounts(file) {
  const db = new DatabaseSync(file);
  db.exec(`CREATE TABLE IF NOT EXISTS accounts (
    email TEXT PRIMARY KEY, salt BLOB NOT NULL, hash BLOB NOT NULL,
    role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user','admin'))
  )`);
  return db;
}

export function authentication(db) {
  const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const publicKey = keys.publicKey.export({ format: 'jwk' });
  const challenges = new Map();
  const sessions = new Map();
  const dummySalt = randomBytes(16);
  let pending = 0;

  function prune(map) {
    for (const [key, item] of map) if (item.expires <= Date.now()) map.delete(key);
  }

  function challenge(action) {
    prune(challenges);
    if (!['login', 'register'].includes(action)) throw fail(400, 'Неизвестная операция');
    if (challenges.size >= 1000) throw fail(429, 'Попробуйте позже');
    const nonce = randomBytes(16).toString('hex');
    challenges.set(nonce, { action, expires: Date.now() + 60000 });
    return { nonce, publicKey };
  }

  function decrypt(action, body) {
    if (typeof body.ciphertext !== 'string' || typeof body.nonce !== 'string')
      throw fail(400, 'Ожидается зашифрованный пароль');
    const token = challenges.get(body.nonce);
    challenges.delete(body.nonce);
    if (!token || token.action !== action || token.expires <= Date.now())
      throw fail(400, 'Повторите отправку формы');
    try {
      const clear = privateDecrypt(
        { key: keys.privateKey, padding: constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' },
        Buffer.from(body.ciphertext, 'base64'),
      ).toString('utf8');
      if (!clear.startsWith(body.nonce + ':')) throw Error();
      const password = clear.slice(body.nonce.length + 1);
      if (!password || Buffer.byteLength(password) > 128) throw Error();
      return password;
    } catch {
      throw fail(400, 'Некорректный пароль');
    }
  }

  async function signIn(action, body) {
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      throw fail(400, 'Проверьте email');
    const password = decrypt(action, body);
    if (pending >= 4) throw fail(429, 'Попробуйте позже');
    pending++;
    try {
      if (action === 'register') {
        if (password.length < 12) throw fail(400, 'Минимум 12 символов в пароле');
        const salt = randomBytes(16);
        const hash = await hashPassword(password, salt);
        const result = db
          .prepare('INSERT OR IGNORE INTO accounts(email,salt,hash) VALUES(?,?,?)')
          .run(email, salt, hash);
        if (!result.changes) throw fail(409, 'Этот email уже зарегистрирован');
      } else {
        const row = db.prepare('SELECT salt,hash FROM accounts WHERE email=?').get(email);
        const hash = await hashPassword(password, row?.salt ?? dummySalt);
        if (!row || !timingSafeEqual(hash, row.hash)) throw fail(401, 'Неверный email или пароль');
      }
      prune(sessions);
      const id = randomBytes(32).toString('hex');
      sessions.set(id, { email, expires: Date.now() + lifetime * 1000 });
      return { id, account: current(id) };
    } finally {
      pending--;
    }
  }

  function current(id) {
    const session = sessions.get(id);
    if (!session || session.expires <= Date.now()) {
      sessions.delete(id);
      return null;
    }
    return db.prepare('SELECT email,role FROM accounts WHERE email=?').get(session.email);
  }
  return { challenge, signIn, current, logout: (id) => sessions.delete(id) };
}

export function cookie(id, secure) {
  return `forms_session=${id}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${id ? lifetime : 0}${secure ? '; Secure' : ''}`;
}
