import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createAuth } from './auth.js';

const COLORS = ['violet', 'teal', 'brick', 'navy', 'olive', 'plum'];

class BadInput extends Error {}

function text(value, label, { max = 200, required = false } = {}) {
  const clean = typeof value === 'string' ? value.trim() : '';
  if (required && !clean) throw new BadInput(`${label} is missing.`);
  if (clean.length > max) throw new BadInput(`${label} is longer than ${max} characters.`);
  return clean;
}

// Only real links, so a saved "javascript:" address can never run.
function link(value) {
  const clean = text(value, 'Notes link', { max: 2000 });
  if (!clean) return '';
  let url;
  try { url = new URL(clean); } catch { throw new BadInput('Notes link must be a full address, like https://...'); }
  if (!['http:', 'https:', 'onenote:'].includes(url.protocol)) {
    throw new BadInput('Notes link must start with https://, http:// or onenote:');
  }
  return clean;
}

function date(value) {
  const day = new Date(`${value}T00:00:00Z`);
  // The second check catches days that roll over, like 30 February.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(day.getTime()) || !day.toISOString().startsWith(value)) throw new BadInput('Due date must be a real date.');
  return value;
}

const readCourse = (body) => ({
  name: text(body.name, 'Course name', { required: true, max: 100 }),
  teacher: text(body.teacher, 'Teacher', { max: 100 }),
  link: link(body.link),
  color: COLORS.includes(body.color) ? body.color : COLORS[0],
});

export function createApp(db, { secureCookies = false, rateLimits = true, staticDir } = {}) {
  const app = express();
  const auth = createAuth(db, { secureCookies });
  app.disable('x-powered-by');
  app.use(helmet({
    contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
    strictTransportSecurity: secureCookies,
  }));
  app.use(express.json({ limit: '500kb' }));

  const slow = rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: 20,
    skip: () => !rateLimits,
    message: { error: 'Too many tries. Wait ten minutes and try again.' },
  });

  const sql = {
    courses: db.prepare('SELECT id, name, teacher, link, color FROM courses WHERE user_id = ? ORDER BY name COLLATE NOCASE'),
    course: db.prepare('SELECT id FROM courses WHERE id = ? AND user_id = ?'),
    addCourse: db.prepare('INSERT INTO courses (id, user_id, name, teacher, link, color) VALUES (?, ?, ?, ?, ?, ?)'),
    editCourse: db.prepare('UPDATE courses SET name = ?, teacher = ?, link = ?, color = ? WHERE id = ? AND user_id = ?'),
    dropCourse: db.prepare('DELETE FROM courses WHERE id = ? AND user_id = ?'),
    assignments: db.prepare(`SELECT id, course_id AS courseId, name, due_date AS dueDate, completed
      FROM assignments WHERE user_id = ? ORDER BY due_date, name COLLATE NOCASE`),
    addAssignment: db.prepare('INSERT INTO assignments (id, user_id, course_id, name, due_date, completed) VALUES (?, ?, ?, ?, ?, ?)'),
    editAssignment: db.prepare('UPDATE assignments SET course_id = ?, name = ?, due_date = ?, completed = ? WHERE id = ? AND user_id = ?'),
    dropAssignment: db.prepare('DELETE FROM assignments WHERE id = ? AND user_id = ?'),
    focus: db.prepare(`SELECT id, course_id AS courseId, minutes, finished_at AS finishedAt
      FROM focus_sessions WHERE user_id = ? AND finished_at >= ? ORDER BY finished_at`),
    addFocus: db.prepare('INSERT INTO focus_sessions (id, user_id, course_id, minutes, finished_at) VALUES (?, ?, ?, ?, ?)'),
    dropUser: db.prepare('DELETE FROM users WHERE id = ?'),
  };

  function ownCourse(id, userId) {
    if (typeof id !== 'string' || !sql.course.get(id, userId)) throw new BadInput('Choose one of your courses.');
    return id;
  }
  const readAssignment = (body, userId) => ({
    name: text(body.name, 'Assignment name', { required: true }),
    courseId: ownCourse(body.courseId, userId),
    dueDate: date(body.dueDate),
    completed: body.completed === true,
  });
  const found = (result, res) => (result.changes ? res.status(204).end() : res.status(404).json({ error: 'Not found' }));

  // Accounts
  const credentials = (body) => ({
    username: text(body?.username, 'Username', { required: true, max: 40 }),
    password: typeof body?.password === 'string' ? body.password.slice(0, 200) : '',
  });

  app.post('/api/register', slow, async (req, res) => {
    const { username, password } = credentials(req.body);
    if (password.length < 8) throw new BadInput('Use a password with at least 8 characters.');
    const user = await auth.register(res, username, password);
    if (!user) return res.status(409).json({ error: 'That username is taken.' });
    res.status(201).json({ username: user.username });
  });

  app.post('/api/login', slow, async (req, res) => {
    const { username, password } = credentials(req.body);
    const user = await auth.login(res, username, password);
    if (!user) return res.status(401).json({ error: 'Wrong username or password.' });
    res.json({ username: user.username });
  });

  app.post('/api/logout', (req, res) => { auth.logout(req, res); res.status(204).end(); });

  // Everything below belongs to the signed-in user.
  const api = express.Router();
  api.use(auth.require);

  api.get('/planner', (req, res) => {
    const since = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString();
    res.json({
      username: req.user.username,
      courses: sql.courses.all(req.user.id),
      assignments: sql.assignments.all(req.user.id).map((a) => ({ ...a, completed: Boolean(a.completed) })),
      focus: sql.focus.all(req.user.id, since),
    });
  });

  api.post('/courses', (req, res) => {
    const c = readCourse(req.body ?? {});
    const id = randomUUID();
    sql.addCourse.run(id, req.user.id, c.name, c.teacher, c.link, c.color);
    res.status(201).json({ id, ...c });
  });
  api.put('/courses/:id', (req, res) => {
    const c = readCourse(req.body ?? {});
    found(sql.editCourse.run(c.name, c.teacher, c.link, c.color, req.params.id, req.user.id), res);
  });
  api.delete('/courses/:id', (req, res) => found(sql.dropCourse.run(req.params.id, req.user.id), res));

  api.post('/assignments', (req, res) => {
    const a = readAssignment(req.body ?? {}, req.user.id);
    const id = randomUUID();
    sql.addAssignment.run(id, req.user.id, a.courseId, a.name, a.dueDate, Number(a.completed));
    res.status(201).json({ id, ...a });
  });
  api.put('/assignments/:id', (req, res) => {
    const a = readAssignment(req.body ?? {}, req.user.id);
    found(sql.editAssignment.run(a.courseId, a.name, a.dueDate, Number(a.completed), req.params.id, req.user.id), res);
  });
  api.delete('/assignments/:id', (req, res) => found(sql.dropAssignment.run(req.params.id, req.user.id), res));

  api.post('/focus', (req, res) => {
    const { courseId, minutes } = req.body ?? {};
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 180) throw new BadInput('Minutes must be between 1 and 180.');
    const row = {
      id: randomUUID(),
      courseId: courseId ? ownCourse(courseId, req.user.id) : null,
      minutes,
      finishedAt: new Date().toISOString(),
    };
    sql.addFocus.run(row.id, req.user.id, row.courseId, row.minutes, row.finishedAt);
    res.status(201).json(row);
  });

  // Brings over what the first version of StudyHub kept in the browser. All or nothing.
  api.post('/import', (req, res) => {
    const { courses = [], assignments = [] } = req.body ?? {};
    if (!Array.isArray(courses) || !Array.isArray(assignments) || courses.length > 200 || assignments.length > 2000) {
      throw new BadInput('This is not a StudyHub export.');
    }
    db.exec('BEGIN');
    try {
      const newIds = new Map();
      courses.forEach((old, i) => {
        const c = readCourse({ ...old, link: old.link ?? old.onenoteLink, color: old.color ?? COLORS[i % COLORS.length] });
        const id = randomUUID();
        newIds.set(old.id, id);
        sql.addCourse.run(id, req.user.id, c.name, c.teacher, c.link, c.color);
      });
      for (const old of assignments) {
        const a = readAssignment({ ...old, courseId: newIds.get(old.courseId) }, req.user.id);
        sql.addAssignment.run(randomUUID(), req.user.id, a.courseId, a.name, a.dueDate, Number(a.completed));
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
    res.status(201).json({ courses: courses.length, assignments: assignments.length });
  });

  api.delete('/account', (req, res) => {
    sql.dropUser.run(req.user.id);
    auth.logout(req, res);
    res.status(204).end();
  });

  app.use('/api', api);
  app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

  if (staticDir && fs.existsSync(path.join(staticDir, 'index.html'))) {
    app.use(express.static(staticDir));
    app.use((req, res) => res.sendFile('index.html', { root: staticDir }));
  }

  app.use((err, req, res, _next) => {
    if (err instanceof BadInput) return res.status(400).json({ error: err.message });
    if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ error: 'The request could not be read.' });
    console.error(err);
    res.status(500).json({ error: 'Something broke on the server. Nothing was changed.' });
  });

  return app;
}
