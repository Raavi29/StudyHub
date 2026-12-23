// @vitest-environment jsdom
import { act, cleanup, render, renderHook, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../src/App';
import { addDays, toDay } from '../src/lib/dates';
import { useTimer } from '../src/lib/useTimer';

const today = toDay(new Date());
const planner = () => ({
  username: 'asha',
  courses: [{ id: 'c1', name: 'Networks', teacher: 'Dr Rao', link: '', color: 'teal' }],
  assignments: [
    { id: 'a1', name: 'Subnetting sheet', courseId: 'c1', dueDate: addDays(today, -2), completed: false },
    { id: 'a2', name: 'Lab report', courseId: 'c1', dueDate: addDays(today, 3), completed: false },
  ],
  focus: [],
});

let routes: Record<string, () => { status?: number; body?: unknown }>;
beforeEach(() => {
  localStorage.clear();
  routes = { 'GET /api/planner': () => ({ body: planner() }) };
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    const { status = 200, body } = (routes[`${init?.method} ${url}`] ?? (() => ({ status: 404, body: { error: 'Not found' } })))();
    return new Response(status === 204 ? null : JSON.stringify(body), { status });
  }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('screens', () => {
  it('shows late work now and puts the rest on its day', async () => {
    render(<App />);
    const due = (await screen.findByRole('heading', { name: 'Due now' })).closest('section')!;
    expect(within(due).getByText('Subnetting sheet')).toBeInTheDocument();
    expect(within(due).getByText('2 days late')).toBeInTheDocument();
    expect(within(due).queryByText('Lab report')).not.toBeInTheDocument();
    expect(screen.getByText('Lab report')).toBeInTheDocument();
  });

  it('asks for a sign in when the server says so', async () => {
    routes['GET /api/planner'] = () => ({ status: 401, body: { error: 'Sign in first.' } });
    render(<App />);
    expect(await screen.findByRole('button', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('does not tick an assignment when saving it failed', async () => {
    routes['PUT /api/assignments/a1'] = () => ({ status: 500, body: { error: 'Something went wrong.' } });
    render(<App />);
    const box = await screen.findByRole('checkbox', { name: /Subnetting sheet/ });
    await userEvent.click(box);
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong.');
    expect(box).toHaveAttribute('aria-checked', 'false');
  });

  it('says how much goes with a course before deleting it', async () => {
    routes['DELETE /api/courses/c1'] = () => ({ status: 204 });
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Courses' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete Networks' }));
    await userEvent.click(screen.getByRole('button', { name: 'Delete with 2 assignments' }));
    await waitFor(() => expect(screen.queryByText('Networks')).not.toBeInTheDocument());
  });

  it('offers to move data from the old version and then forgets it', async () => {
    localStorage.setItem('studyhub_courses', JSON.stringify([{ id: '1', name: 'Old course' }]));
    routes['POST /api/import'] = () => ({ status: 201, body: { courses: 1, assignments: 0 } });
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Move them to my account' }));
    await waitFor(() => expect(localStorage.getItem('studyhub_courses')).toBeNull());
  });
});

describe('timer', () => {
  it('finishes on time even when the tab was asleep, and counts the session once', () => {
    vi.useFakeTimers();
    const done = vi.fn();
    const { result } = renderHook(() => useTimer(done));
    act(() => result.current.set(25, 'focus'));
    act(() => result.current.start());
    act(() => vi.advanceTimersByTime(10_000));
    expect(result.current.clock).toBe('24:50');

    vi.setSystemTime(Date.now() + 30 * 60_000); // the browser froze the tab for half an hour
    act(() => vi.advanceTimersByTime(1000));
    expect(done).toHaveBeenCalledTimes(1);
    expect(done).toHaveBeenCalledWith(25, null);
    expect(result.current).toMatchObject({ phase: 'break', clock: '05:00', running: false });
  });

  it('pauses, continues and survives a reload', () => {
    vi.useFakeTimers();
    const first = renderHook(() => useTimer(vi.fn()));
    act(() => first.result.current.start());
    act(() => vi.advanceTimersByTime(60_000));
    act(() => first.result.current.pause());
    act(() => vi.advanceTimersByTime(60_000));
    expect(first.result.current.clock).toBe('24:00');
    act(() => first.result.current.start());
    first.unmount();
    vi.advanceTimersByTime(60_000);
    const second = renderHook(() => useTimer(vi.fn()));
    act(() => vi.advanceTimersByTime(250));
    expect(second.result.current).toMatchObject({ clock: '23:00', running: true });
  });
});
