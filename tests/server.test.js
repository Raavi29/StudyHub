import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../server/app.js';
import { openDb } from '../server/db.js';

let app;
let db;
beforeEach(() => {
  db = openDb(':memory:');
  app = createApp(db, { rateLimits: false });
});

async function student(name = 'asha') {
  const agent = request.agent(app);
  await agent.post('/api/register').send({ username: name, password: 'long enough' }).expect(201);
  return agent;
}
const addCourse = async (agent, extra = {}) =>
  (await agent.post('/api/courses').send({ name: 'Networks', teacher: 'Dr Rao', link: '', color: 'teal', ...extra }).expect(201)).body;

describe('accounts', () => {
  it('keeps the planner closed to anyone who is not signed in', async () => {
    await request(app).get('/api/planner').expect(401);
    await request(app).post('/api/courses').send({ name: 'X' }).expect(401);
  });

  it('signs in with the right password only, and signs out', async () => {
    await student();
    await request(app).post('/api/login').send({ username: 'asha', password: 'wrong one' }).expect(401);
    await request(app).post('/api/login').send({ username: 'nobody', password: 'long enough' }).expect(401);
    const agent = request.agent(app);
    const res = await agent.post('/api/login').send({ username: 'ASHA', password: 'long enough' }).expect(200);
    expect(res.headers['set-cookie'][0]).toMatch(/HttpOnly.*SameSite=Strict|SameSite=Strict.*HttpOnly/);
    await agent.get('/api/planner').expect(200);
    await agent.post('/api/logout').expect(204);
    await agent.get('/api/planner').expect(401);
  });

  it('refuses short passwords and taken names', async () => {
    await student();
    await request(app).post('/api/register').send({ username: 'ravi', password: 'short' }).expect(400);
    await request(app).post('/api/register').send({ username: 'Asha', password: 'long enough' }).expect(409);
  });

  it('never stores the password or the cookie as they are', async () => {
    const agent = await student();
    const user = db.prepare('SELECT * FROM users').get();
    expect(JSON.stringify(user, (_, v) => (v instanceof Uint8Array ? Buffer.from(v).toString() : v))).not.toContain('long enough');
    const cookie = (await agent.post('/api/login').send({ username: 'asha', password: 'long enough' })).headers['set-cookie'][0];
    const token = cookie.match(/studyhub=([^;]+)/)[1];
    expect(JSON.stringify(db.prepare('SELECT * FROM logins').all())).not.toContain(token);
  });

  it('deletes an account with everything in it', async () => {
    const agent = await student();
    const course = await addCourse(agent);
    await agent.post('/api/assignments').send({ name: 'Lab 1', courseId: course.id, dueDate: '2027-01-05' }).expect(201);
    await agent.delete('/api/account').expect(204);
    for (const table of ['users', 'logins', 'courses', 'assignments']) {
      expect(db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get().n).toBe(0);
    }
  });
});

describe('planner', () => {
  it('adds, edits and removes courses and assignments', async () => {
    const agent = await student();
    const course = await addCourse(agent);
    const { body: lab } = await agent.post('/api/assignments').send({ name: 'Lab 1', courseId: course.id, dueDate: '2027-01-05' }).expect(201);
    await agent.put(`/api/assignments/${lab.id}`).send({ ...lab, completed: true }).expect(204);
    await agent.put(`/api/courses/${course.id}`).send({ ...course, name: 'Computer Networks' }).expect(204);
    let { body } = await agent.get('/api/planner').expect(200);
    expect(body.courses[0].name).toBe('Computer Networks');
    expect(body.assignments).toEqual([{ ...lab, completed: true }]);

    await agent.delete(`/api/courses/${course.id}`).expect(204);
    ({ body } = await agent.get('/api/planner'));
    expect(body).toMatchObject({ courses: [], assignments: [] });
  });

  it('does not let one student read or change what belongs to another', async () => {
    const asha = await student('asha');
    const ravi = await student('ravi');
    const course = await addCourse(asha);
    const { body: lab } = await asha.post('/api/assignments').send({ name: 'Lab 1', courseId: course.id, dueDate: '2027-01-05' });
    const own = await addCourse(ravi, { name: 'Maths' });

    expect((await ravi.get('/api/planner')).body.assignments).toEqual([]);
    await ravi.put(`/api/courses/${course.id}`).send({ ...course, name: 'Mine now' }).expect(404);
    await ravi.delete(`/api/courses/${course.id}`).expect(404);
    await ravi.put(`/api/assignments/${lab.id}`).send({ ...lab, courseId: own.id }).expect(404);
    await ravi.delete(`/api/assignments/${lab.id}`).expect(404);
    await ravi.post('/api/assignments').send({ name: 'Sneaky', courseId: course.id, dueDate: '2027-01-05' }).expect(400);
    await ravi.post('/api/focus').send({ minutes: 25, courseId: course.id }).expect(400);
    expect((await asha.get('/api/planner')).body.courses[0].name).toBe('Networks');
  });

  it.each(['2027-02-30', '2027-13-01', '05/01/2027', '', null, 20270105])('refuses the due date %j', async (dueDate) => {
    const agent = await student();
    const course = await addCourse(agent);
    await agent.post('/api/assignments').send({ name: 'Lab', courseId: course.id, dueDate }).expect(400);
  });

  it('only accepts note links that a browser can open safely', async () => {
    const agent = await student();
    const send = (link) => agent.post('/api/courses').send({ name: 'Networks', link });
    await send('javascript:alert(1)').expect(400);
    await send('data:text/html,hello').expect(400);
    await send('https://example.com/notes').expect(201);
    await send('onenote:https://example.com/notes').expect(201);
  });

  it('saves focus sessions and keeps them when the course goes', async () => {
    const agent = await student();
    const course = await addCourse(agent);
    await agent.post('/api/focus').send({ minutes: 25, courseId: course.id }).expect(201);
    await agent.post('/api/focus').send({ minutes: 0 }).expect(400);
    await agent.post('/api/focus').send({ minutes: '25' }).expect(400);
    await agent.delete(`/api/courses/${course.id}`).expect(204);
    expect((await agent.get('/api/planner')).body.focus).toMatchObject([{ minutes: 25, courseId: null }]);
  });
});

describe('moving from the old browser-only StudyHub', () => {
  const old = {
    courses: [{ id: 'c1', name: 'Networks', teacher: 'Dr Rao', onenoteLink: 'https://example.com/n' }],
    assignments: [{ id: 'a1', name: 'Lab 1', courseId: 'c1', dueDate: '2027-01-05', completed: true }],
  };

  it('brings courses and assignments over', async () => {
    const agent = await student();
    await agent.post('/api/import').send(old).expect(201);
    const { body } = await agent.get('/api/planner');
    expect(body.courses[0]).toMatchObject({ name: 'Networks', link: 'https://example.com/n' });
    expect(body.assignments[0]).toMatchObject({ name: 'Lab 1', completed: true, courseId: body.courses[0].id });
  });

  it('saves nothing when one entry is broken', async () => {
    const agent = await student();
    const broken = { ...old, assignments: [...old.assignments, { name: 'Lab 2', courseId: 'gone', dueDate: '2027-01-05' }] };
    await agent.post('/api/import').send(broken).expect(400);
    expect((await agent.get('/api/planner')).body.courses).toEqual([]);
  });
});

it('answers bad JSON with a plain message, not a stack trace', async () => {
  const res = await request(app).post('/api/login').set('Content-Type', 'application/json').send('{oops').expect(400);
  expect(res.text).not.toContain('node_modules');
});

it('slows down password guessing', async () => {
  const strict = createApp(db);
  const tries = [];
  for (let i = 0; i < 21; i += 1) tries.push((await request(strict).post('/api/login').send({ username: 'x', password: 'y' })).status);
  expect(tries.at(-1)).toBe(429);
});
