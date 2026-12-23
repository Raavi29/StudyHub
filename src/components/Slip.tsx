import { Check } from 'lucide-react';
import { dueText, stamp } from '../lib/dates';
import type { Assignment, Course } from '../types';

interface Props {
  assignment: Assignment;
  course?: Course;
  today: string;
  onToggle: (a: Assignment) => void;
  children?: React.ReactNode;
}

/** One assignment, shown as a library date slip: course spine, name, stamped due date. */
export default function Slip({ assignment: a, course, today, onToggle, children }: Props) {
  const late = !a.completed && a.dueDate < today;
  return (
    <li className={`slip-row ${course?.color ?? ''} ${a.completed ? 'done' : ''}`}>
      <button
        className="tick"
        role="checkbox"
        aria-checked={a.completed}
        aria-label={`${a.name}, ${a.completed ? 'done' : 'not done'}`}
        onClick={() => onToggle(a)}
      >
        {a.completed && <Check size={18} strokeWidth={3} aria-hidden />}
      </button>
      <div className="slip-text">
        <span className="slip-name">{a.name}</span>
        <span className="slip-course">{course?.name}</span>
      </div>
      {children}
      <div className={`stamp ${late ? 'late' : ''}`}>
        <span>{stamp(a.dueDate)}</span>
        <small>{a.completed ? 'Done' : dueText(a.dueDate, today)}</small>
      </div>
    </li>
  );
}
