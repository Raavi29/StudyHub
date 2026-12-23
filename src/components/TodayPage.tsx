import { addDays, stamp, toDay, weekday } from '../lib/dates';
import type { Assignment, Page, Planner } from '../types';
import Slip from './Slip';

interface Props {
  planner: Planner;
  onToggle: (a: Assignment) => void;
  onPage: (page: Page) => void;
}

export default function TodayPage({ planner, onToggle, onPage }: Props) {
  const today = toDay(new Date());
  const open = planner.assignments.filter((a) => !a.completed);
  const now = open.filter((a) => a.dueDate <= today).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const course = (id: string) => planner.courses.find((c) => c.id === id);
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i + 1));
  const focusToday = planner.focus.filter((f) => toDay(new Date(f.finishedAt)) === today);
  const minutes = focusToday.reduce((sum, f) => sum + f.minutes, 0);

  if (planner.courses.length === 0) {
    return (
      <section className="empty">
        <h1>Start with your courses</h1>
        <p>Add the courses you take this semester. Then every assignment and focus session can belong to one.</p>
        <button className="primary" onClick={() => onPage('courses')}>Add a course</button>
      </section>
    );
  }

  return (
    <>
      <h1>{new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}</h1>

      <section>
        <h2>Due now</h2>
        {now.length === 0
          ? <p className="hint">Nothing is due today and nothing is late.</p>
          : <ul className="slips">{now.map((a) => <Slip key={a.id} assignment={a} course={course(a.courseId)} today={today} onToggle={onToggle} />)}</ul>}
      </section>

      <section>
        <h2>The next seven days</h2>
        <ol className="week">
          {week.map((day) => {
            const due = open.filter((a) => a.dueDate === day);
            return (
              <li key={day} className={due.length ? '' : 'free'}>
                <h3>{weekday(day)} <span>{stamp(day)}</span></h3>
                {due.map((a) => (
                  <p key={a.id} className={`tag ${course(a.courseId)?.color ?? ''}`}>{a.name}<small>{course(a.courseId)?.name}</small></p>
                ))}
              </li>
            );
          })}
        </ol>
      </section>

      <section className="focus-line">
        <p>
          {minutes === 0
            ? 'No focus sessions yet today.'
            : `${minutes} minutes of focus today, in ${focusToday.length} ${focusToday.length === 1 ? 'session' : 'sessions'}.`}
        </p>
        <button onClick={() => onPage('timer')}>Open the focus timer</button>
      </section>
    </>
  );
}
