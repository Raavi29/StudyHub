# StudyHub

A study planner for one semester: your courses, what is due and when, and how much you focused.

![The Today page with late work, work due today and the next seven days](docs/today.png)

- **Today** shows what is late, what is due today and the next seven days.
- **Assignments** are grouped into late, this week, later and done, and can be filtered by course.
- **Courses** have a colour, a teacher and a link to your notes (OneNote, Drive or any web address).
- **Focus timer** has 25 and 50 minute sessions with breaks. Finished sessions are saved against a course and drawn as a bar for each of the last seven days.

Each student has their own account, so the same planner opens on a laptop and a phone.

## Run it

You need [Node.js](https://nodejs.org) 22.13 or newer. There is no database to install.

```bash
npm install
npm run build
npm start          # http://localhost:3001
```

While you change the code, use `npm run dev` instead and open http://localhost:5173. It reloads as you save.

Settings are environment variables, all optional:

| Name | Default | What it does |
| --- | --- | --- |
| `PORT` | `3001` | Port to listen on |
| `HOST` | `127.0.0.1` | Set to `0.0.0.0` to let other devices on your network open it |
| `DB_PATH` | `data/studyhub.db` | Where the database file lives. Copy this file to back up everything |
| `SECURE_COOKIES` | off | Set to `1` when the site is served over HTTPS |

## How it works

```
Browser (React, src/)  --/api-->  Express server (server/)  -->  SQLite file (data/studyhub.db)
```

1. `src/App.tsx` loads the whole planner once from `GET /api/planner` and keeps it in memory.
2. Every change goes to the server first. The screen only updates when the server says it was saved, so what you see is what is stored.
3. `server/app.js` holds the routes. Every query that touches a course or an assignment also checks `user_id`, so one student can never read or edit another's work.
4. `server/auth.js` handles accounts. Passwords are stored as scrypt hashes. The sign-in cookie is a random token that page scripts cannot read, and the database only holds a hash of it.
5. `server/db.js` creates the tables. Deleting a course deletes its assignments, and deleting an account deletes everything, because the foreign keys say so.

Two details worth reading in the code:

- **Due dates** (`src/lib/dates.ts`) are calendar days, not moments in time. `new Date("2027-01-05")` means midnight in London, which is still 4 January in New York, so dates are never parsed that way here.
- **The timer** (`src/lib/useTimer.ts`) stores the time it will end and compares that with the clock. Counting down one second per tick drifts, because browsers slow down tabs you are not looking at.

## Tests

```bash
npm test           # server, date and screen tests
npm run lint
npm run typecheck
```

The server tests cover signing in, one student trying to reach another's data, bad dates and links, and moving over data from the first version of StudyHub, which kept everything in the browser.

## Not included

- No password reset, because the app has no email. Whoever runs the server can delete the account row.
- It is built for one server and one database file. That is plenty for a class, not for a whole university.

The fonts, Atkinson Hyperlegible and Archivo Narrow, are included under the SIL Open Font License (see `src/fonts/`).
