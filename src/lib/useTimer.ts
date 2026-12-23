import { useCallback, useEffect, useRef, useState } from 'react';

export type Phase = 'focus' | 'break';

interface TimerState {
  phase: Phase;
  minutes: number;
  courseId: string | null;
  endsAt: number | null; // set while running
  leftMs: number; // used while paused
}

const KEY = 'studyhub_timer';
const fresh = (minutes = 25, phase: Phase = 'focus', courseId: string | null = null): TimerState =>
  ({ phase, minutes, courseId, endsAt: null, leftMs: minutes * 60_000 });

function restore(): TimerState {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (saved && typeof saved.leftMs === 'number' && typeof saved.minutes === 'number') return saved;
  } catch { /* fall through to a fresh timer */ }
  return fresh();
}

/**
 * Counts down to a fixed end time instead of subtracting a second per tick, so it stays right
 * when the browser slows down a background tab, and carries on after a page reload.
 */
export function useTimer(onFocusDone: (minutes: number, courseId: string | null) => void) {
  const [state, setState] = useState(restore);
  const [now, setNow] = useState(Date.now);
  const done = useRef(onFocusDone);
  done.current = onFocusDone;

  useEffect(() => localStorage.setItem(KEY, JSON.stringify(state)), [state]);

  const { endsAt } = state;
  useEffect(() => {
    if (endsAt === null) return;
    let finished = false;
    const tick = () => {
      setNow(Date.now());
      if (finished || Date.now() < endsAt) return;
      finished = true;
      clearInterval(id);
      const { phase, minutes, courseId } = state;
      if (phase === 'focus') done.current(minutes, courseId);
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification(phase === 'focus' ? 'Focus session finished' : 'Break is over', {
          body: phase === 'focus' ? 'Take a short break.' : 'Ready for the next session?',
        });
      }
      setState(phase === 'focus' ? fresh(5, 'break', courseId) : fresh(25, 'focus', courseId));
    };
    const id = setInterval(tick, 250);
    tick();
    return () => clearInterval(id);
    // Only the end time starts or stops the clock.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [endsAt]);

  const start = useCallback(() => {
    if ('Notification' in window && Notification.permission === 'default') void Notification.requestPermission();
    setNow(Date.now());
    setState((s) => ({ ...s, endsAt: Date.now() + s.leftMs }));
  }, []);
  const pause = useCallback(() => {
    setState((s) => (s.endsAt === null ? s : { ...s, leftMs: Math.max(0, s.endsAt - Date.now()), endsAt: null }));
  }, []);
  const set = useCallback((minutes: number, phase: Phase) => setState((s) => fresh(minutes, phase, s.courseId)), []);
  const setCourse = useCallback((courseId: string | null) => setState((s) => ({ ...s, courseId })), []);

  const leftMs = endsAt === null ? state.leftMs : Math.max(0, endsAt - now);
  const seconds = Math.ceil(leftMs / 1000);
  return {
    phase: state.phase,
    minutes: state.minutes,
    courseId: state.courseId,
    running: endsAt !== null,
    clock: `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`,
    portion: 1 - leftMs / (state.minutes * 60_000),
    start,
    pause,
    reset: () => set(state.minutes, state.phase),
    set,
    setCourse,
  };
}

export type Timer = ReturnType<typeof useTimer>;
