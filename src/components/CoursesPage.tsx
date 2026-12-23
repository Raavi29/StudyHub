import { useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { COLORS, type Color, type Course, type New, type Planner } from '../types';

interface Props {
  planner: Planner;
  onSave: (c: New<Course> & { id?: string }) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
}

type Draft = New<Course> & { id?: string };

export default function CoursesPage({ planner, onSave, onDelete }: Props) {
  const { courses, assignments } = planner;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);

  const blank = (): Draft => ({ name: '', teacher: '', link: '', color: COLORS[courses.length % COLORS.length] });
  const set = (patch: Partial<Draft>) => setDraft((d) => d && { ...d, ...patch });

  return (
    <>
      <div className="heading">
        <h1>Courses</h1>
        {!draft && <button className="primary" onClick={() => setDraft(blank())}>Add course</button>}
      </div>

      {draft && (
        <form className="slip" onSubmit={async (e) => { e.preventDefault(); if (await onSave(draft)) setDraft(null); }}>
          <h2>{draft.id ? 'Edit course' : 'New course'}</h2>
          <label>Course name<input value={draft.name} onChange={(e) => set({ name: e.target.value })} required maxLength={100} autoFocus /></label>
          <label>Teacher (optional)<input value={draft.teacher} onChange={(e) => set({ teacher: e.target.value })} maxLength={100} /></label>
          <label>
            Link to your notes (optional)
            <input value={draft.link} onChange={(e) => set({ link: e.target.value })} placeholder="OneNote, Drive or any other address" />
          </label>
          <fieldset>
            <legend>Colour</legend>
            {COLORS.map((c: Color) => (
              <label key={c} className={`swatch ${c}`}>
                <input type="radio" name="color" aria-label={c} checked={draft.color === c} onChange={() => set({ color: c })} />
              </label>
            ))}
          </fieldset>
          <div className="buttons">
            <button className="primary">Save course</button>
            <button type="button" className="plain" onClick={() => setDraft(null)}>Cancel</button>
          </div>
        </form>
      )}

      {courses.length === 0 && !draft && <p className="hint">No courses yet. Add the first one to start planning.</p>}

      <ul className="shelf">
        {courses.map((c) => {
          const mine = assignments.filter((a) => a.courseId === c.id);
          const open = mine.filter((a) => !a.completed).length;
          return (
            <li key={c.id} className={c.color}>
              <h2>{c.name}</h2>
              <p>{c.teacher}</p>
              <p>{mine.length === 0 ? 'No assignments' : `${open} to do, ${mine.length - open} done`}</p>
              {c.link && <a href={c.link} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden /> Open notes</a>}
              {removing === c.id
                ? (
                  <div className="buttons" role="group" aria-label={`Delete ${c.name}?`}>
                    <button className="danger" onClick={async () => { await onDelete(c.id); setRemoving(null); }}>
                      Delete{mine.length > 0 && ` with ${mine.length} ${mine.length === 1 ? 'assignment' : 'assignments'}`}
                    </button>
                    <button onClick={() => setRemoving(null)}>Keep</button>
                  </div>
                )
                : (
                  <div className="buttons">
                    <button aria-label={`Edit ${c.name}`} onClick={() => setDraft(c)}>Edit</button>
                    <button aria-label={`Delete ${c.name}`} onClick={() => setRemoving(c.id)}>Delete</button>
                  </div>
                )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
