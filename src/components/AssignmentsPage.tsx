import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { addDays, toDay } from '../lib/dates';
import type { Assignment, New, Page, Planner } from '../types';
import Slip from './Slip';

interface Props {
  planner: Planner;
  onSave: (a: New<Assignment> & { id?: string }) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
  onToggle: (a: Assignment) => void;
  onPage: (page: Page) => void;
}

type Draft = New<Assignment> & { id?: string };

export default function AssignmentsPage({ planner, onSave, onDelete, onToggle, onPage }: Props) {
  const { courses, assignments } = planner;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [only, setOnly] = useState('');
  const today = toDay(new Date());

  const shown = assignments
    .filter((a) => !only || a.courseId === only)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.name.localeCompare(b.name));
  const open = shown.filter((a) => !a.completed);
  const inAWeek = addDays(today, 7);
  const groups = [
    { title: 'Late', items: open.filter((a) => a.dueDate < today) },
    { title: 'This week', items: open.filter((a) => a.dueDate >= today && a.dueDate <= inAWeek) },
    { title: 'Later', items: open.filter((a) => a.dueDate > inAWeek) },
    { title: 'Done', items: shown.filter((a) => a.completed).reverse() },
  ].filter((g) => g.items.length > 0);

  const set = (patch: Partial<Draft>) => setDraft((d) => d && { ...d, ...patch });

  if (courses.length === 0) {
    return (
      <section className="empty">
        <h1>Assignments</h1>
        <p>Assignments belong to a course, so add a course first.</p>
        <button className="primary" onClick={() => onPage('courses')}>Add a course</button>
      </section>
    );
  }

  return (
    <>
      <div className="heading">
        <h1>Assignments</h1>
        <label className="inline">
          Show
          <select value={only} onChange={(e) => setOnly(e.target.value)}>
            <option value="">All courses</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        {!draft && (
          <button className="primary" onClick={() => setDraft({ name: '', courseId: only || courses[0].id, dueDate: today, completed: false })}>
            Add assignment
          </button>
        )}
      </div>

      {draft && (
        <form className="slip" onSubmit={async (e) => { e.preventDefault(); if (await onSave(draft)) setDraft(null); }}>
          <h2>{draft.id ? 'Edit assignment' : 'New assignment'}</h2>
          <label>What is it?<input value={draft.name} onChange={(e) => set({ name: e.target.value })} required maxLength={200} autoFocus /></label>
          <label>
            Course
            <select value={draft.courseId} onChange={(e) => set({ courseId: e.target.value })}>
              {courses.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label>Due date<input type="date" value={draft.dueDate} onChange={(e) => set({ dueDate: e.target.value })} required /></label>
          <div className="buttons">
            <button className="primary">Save assignment</button>
            <button type="button" className="plain" onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </form>
      )}

      {groups.length === 0 && !draft && <p className="hint">Nothing here yet. Add an assignment with its due date.</p>}

      {groups.map((g) => (
        <section key={g.title}>
          <h2>{g.title}</h2>
          <ul className="slips">
            {g.items.map((a) => (
              <Slip key={a.id} assignment={a} course={courses.find((c) => c.id === a.courseId)} today={today} onToggle={onToggle}>
                <button className="icon" aria-label={`Edit ${a.name}`} onClick={() => setDraft(a)}><Pencil size={18} aria-hidden /></button>
                <button className="icon" aria-label={`Delete ${a.name}`} onClick={() => void onDelete(a.id)}><Trash2 size={18} aria-hidden /></button>
              </Slip>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
