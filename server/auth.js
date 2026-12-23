import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);
const DAYS_30 = 30 * 24 * 60 * 60 * 1000;
const COOKIE = 'studyhub';

async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await derive(password, salt, 32);
  return `${salt.toString('hex')}:${key.toString('hex')}`;
}

async function checkPassword(password, stored) {
  const [salt, key] = stored.split(':').map((part) => Buffer.from(part, 'hex'));
  return timingSafeEqual(await derive(password, salt, 32), key);
}

const hashToken = (token) => createHash('sha256').update(token).digest('hex');

function readCookie(req) {
  const pair = (req.headers.cookie ?? '').split(';').map((p) => p.trim()).find((p) => p.startsWith(`${COOKIE}=`));
  return pair?.slice(COOKIE.length + 1);
}

export function createAuth(db, { secureCookies }) {
  const cookie = { httpOnly: true, sameSite: 'strict', secure: secureCookies, path: '/' };
  // Used when the username is unknown, so both failures take the same time.
  const decoy = hashPassword(randomUUID());

  const sql = {
    byName: db.prepare('SELECT * FROM users WHERE username = ?'),
    addUser: db.prepare('INSERT INTO users (id, username, password_hash, created_at) VALUES (?, ?, ?, ?)'),
    addLogin: db.prepare('INSERT INTO logins (token_hash, user_id, expires_at) VALUES (?, ?, ?)'),
    findLogin: db.prepare(`SELECT users.id, users.username FROM logins
      JOIN users ON users.id = logins.user_id WHERE token_hash = ? AND expires_at > ?`),
    endLogin: db.prepare('DELETE FROM logins WHERE token_hash = ?'),
    clearOld: db.prepare('DELETE FROM logins WHERE expires_at <= ?'),
  };

  function signIn(res, user) {
    const token = randomBytes(32).toString('base64url');
    sql.clearOld.run(Date.now());
    sql.addLogin.run(hashToken(token), user.id, Date.now() + DAYS_30);
    res.cookie(COOKIE, token, { ...cookie, maxAge: DAYS_30 });
  }

  return {
    async register(res, username, password) {
      const user = { id: randomUUID(), username };
      const passwordHash = await hashPassword(password);
      if (sql.byName.get(username)) return null;
      sql.addUser.run(user.id, username, passwordHash, new Date().toISOString());
      signIn(res, user);
      return user;
    },

    async login(res, username, password) {
      const user = sql.byName.get(username);
      const ok = await checkPassword(password, user?.password_hash ?? await decoy);
      if (!user || !ok) return null;
      signIn(res, user);
      return { id: user.id, username: user.username };
    },

    logout(req, res) {
      const token = readCookie(req);
      if (token) sql.endLogin.run(hashToken(token));
      res.clearCookie(COOKIE, cookie);
    },

    require(req, res, next) {
      const token = readCookie(req);
      const user = token && sql.findLogin.get(hashToken(token), Date.now());
      if (!user) return res.status(401).json({ error: 'Sign in first.' });
      req.user = user;
      next();
    },
  };
}
