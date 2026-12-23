import { useCallback, useEffect, useState } from 'react';
import { ApiError, api, forgetOldData, readOldData } from './lib/api';
import { useTimer } from './lib/useTimer';
import type { Assignment, Course, New, Page, Planner } from './types';
import AssignmentsPage from './components/AssignmentsPage';
import CoursesPage from './components/CoursesPage';
import Header from './components/Header';
import SignIn from './components/SignIn';
import TimerPage from './components/TimerPage';
import TodayPage from './components/TodayPage';

type State = { status: 'loading' } | { status: 'signedOut' } | { status: 'failed'; error: string } | { status: 'ready' };

export default function App() {
  const [state, setState] = useState<State>({ status: 'loading' });
  const [planner, setPlanner] = useState<Planner | null>(null);

  const load = useCallback(async () => {
    try {
      setPlanner(await api.planner());
      setState({ status: 'ready' });
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) setState({ status: 'signedOut' });
      else setState({ status: 'failed', error: (err as Error).message });
    }
  }, []);
  useEffect(() => void load(), [load]);

  if (state.status === 'failed') {
    return (
      <main className="center">
        <p role="alert">{state.error}</p>
        <button className="primary" onClick={() => void load()}>Try again</button>
      </main>
    );
  }
  if (state.status === 'signedOut') return <SignIn onDone={load} />;
  if (state.status === 'loading' || !planner) return <main className="center"><p>Loading your planner</p></main>;
  return (
    <Workspace
      planner={planner}
      setPlanner={setPlanner}
      reload={load}
      onSignedOut={() => { setPlanner(null); setState({ status: 'signedOut' }); }}
    />
  );
}

interface WorkspaceProps {
  planner: Planner;
  setPlanner: React.Dispatch<React.SetStateAction<Planner | null>>;
  reload: () => Promise<void>;
  onSignedOut: () => void;
}

function Workspace({ planner, setPlanner, reload, onSignedOut }: WorkspaceProps) {
  const [page, setPage] = useState<Page>('today');
  const [error, setError] = useState('');
  const [oldData, setOldData] = useState(readOldData);

  /** Runs a change on the server and updates the screen only when it worked. */
  const change = async (work: () => Promise<Partial<Planner> | ((p: Planner) => Partial<Planner>)>) => {
    try {
      const patch = await work();
      setPlanner((p) => p && { ...p, ...(typeof patch === 'function' ? patch(p) : patch) });
      setError('');
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) onSignedOut();
      setError((err as Error).message);
      return false;
    }
  };

  const timer = useTimer((minutes, courseId) => {
    const known = planner.courses.some((c) => c.id === courseId) ? courseId : null;
    void change(async () => {
      const row = await api.addFocus(minutes, known);
      return (p) => ({ focus: [...p.focus, row] });
    });
  });

  const saveCourse = (c: New<Course> & { id?: string }) => change(async () => {
    if (c.id) {
      const edited = c as Course;
      await api.editCourse(edited);
      return (p) => ({ courses: p.courses.map((x) => (x.id === edited.id ? edited : x)) });
    }
    const added = await api.addCourse(c);
    return (p) => ({ courses: [...p.courses, added] });
  });
  const dropCourse = (id: string) => change(async () => {
    await api.dropCourse(id);
    return (p) => ({
      courses: p.courses.filter((c) => c.id !== id),
      assignments: p.assignments.filter((a) => a.courseId !== id),
      focus: p.focus.map((f) => (f.courseId === id ? { ...f, courseId: null } : f)),
    });
  });
  const saveAssignment = (a: New<Assignment> & { id?: string }) => change(async () => {
    if (a.id) {
      const edited = a as Assignment;
      await api.editAssignment(edited);
      return (p) => ({ assignments: p.assignments.map((x) => (x.id === edited.id ? edited : x)) });
    }
    const added = await api.addAssignment(a);
    return (p) => ({ assignments: [...p.assignments, added] });
  });
  const dropAssignment = (id: string) => change(async () => {
    await api.dropAssignment(id);
    return (p) => ({ assignments: p.assignments.filter((a) => a.id !== id) });
  });
  const toggle = (a: Assignment) => saveAssignment({ ...a, completed: !a.completed });

  const importOld = async () => {
    const ok = await change(async () => { await api.importOld(oldData!); return {}; });
    if (!ok) return;
    forgetOldData();
    setOldData(null);
    await reload();
  };
  const signOut = async () => { if (await change(async () => { await api.logout(); return {}; })) onSignedOut(); };
  const deleteAccount = async () => { if (await change(async () => { await api.deleteAccount(); return {}; })) onSignedOut(); };

  return (
    <>
      <Header page={page} onPage={setPage} timer={timer} username={planner.username} onSignOut={signOut} onDeleteAccount={deleteAccount} />
      <main className="page">
        {error && <p className="notice bad" role="alert">{error}</p>}
        {oldData && (
          <div className="notice">
            <p>This browser has {oldData.courses.length} courses and {oldData.assignments.length} assignments from the old StudyHub.</p>
            <button className="primary" onClick={() => void importOld()}>Move them to my account</button>
          </div>
        )}
        {page === 'today' && <TodayPage planner={planner} onToggle={toggle} onPage={setPage} />}
        {page === 'assignments' && (
          <AssignmentsPage planner={planner} onSave={saveAssignment} onDelete={dropAssignment} onToggle={toggle} onPage={setPage} />
        )}
        {page === 'courses' && <CoursesPage planner={planner} onSave={saveCourse} onDelete={dropCourse} />}
        {page === 'timer' && <TimerPage planner={planner} timer={timer} />}
      </main>
    </>
  );
}
