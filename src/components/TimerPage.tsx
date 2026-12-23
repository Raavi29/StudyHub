import { addDays, toDay, weekday } from '../lib/dates';
import type { Phase, Timer } from '../lib/useTimer';
import type { Planner } from '../types';

const CHOICES: { label: string; minutes: number; phase: Phase }[] = [
  { label: 'Focus 25', minutes: 25, phase: 'focus' },
  { label: 'Focus 50', minutes: 50, phase: 'focus' },
  { label: 'Break 5', minutes: 5, phase: 'break' },
  { label: 'Break 15', minutes: 15, phase: 'break' },
];

export default function TimerPage({ planner, timer }: { planner: Planner; timer: Timer }) {
  const today = toDay(new Date());
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((day) => ({
    day,
    minutes: planner.focus.filter((f) => toDay(new Date(f.finishedAt)) === day).reduce((sum, f) => sum + f.minutes, 0),
  }));
  const most = Math.max(60, ...days.map((d) => d.minutes));

  return (
    <>
      <h1>Focus timer</h1>
      <section className={`timer ${timer.phase}`}>
        <div className="choices" role="group" aria-label="Length">
          {CHOICES.map((c) => (
            <button
              key={c.label}
              aria-pressed={timer.minutes === c.minutes && timer.phase === c.phase}
              disabled={timer.running}
              onClick={() => timer.set(c.minutes, c.phase)}
            >
              {c.label}
            </button>
          ))}
        </div>
        <p className="clock" role="timer">{timer.clock}</p>
        <div className="track"><div style={{ width: `${timer.portion * 100}%` }} /></div>
        <div className="buttons">
          <button className="primary" onClick={timer.running ? timer.pause : timer.start}>
            {timer.running ? 'Pause' : timer.portion > 0 ? 'Continue' : 'Start'}
          </button>
          <button onClick={timer.reset}>Reset</button>
          <label className="inline">
            Working on
            <select value={timer.courseId ?? ''} onChange={(e) => timer.setCourse(e.target.value || null)}>
              <option value="">No course</option>
              {planner.courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
        </div>
      </section>

      <section>
        <h2>Last seven days</h2>
        <ol className="bars">
          {days.map((d) => (
            <li key={d.day}>
              <span className="amount">{d.minutes || ''}</span>
              <span className="column" style={{ height: `${(d.minutes / most) * 8}rem` }} />
              <span>{d.day === today ? 'Today' : weekday(d.day)}</span>
              <span className="sr-only">{d.minutes} minutes</span>
            </li>
          ))}
        </ol>
        <p className="hint">Minutes of finished focus sessions. Breaks and sessions you reset are not counted.</p>
      </section>
    </>
  );
}
