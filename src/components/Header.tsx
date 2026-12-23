import { useState } from 'react';
import type { Timer } from '../lib/useTimer';
import type { Page } from '../types';

const PAGES: { id: Page; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'assignments', label: 'Assignments' },
  { id: 'courses', label: 'Courses' },
  { id: 'timer', label: 'Focus timer' },
];

interface Props {
  page: Page;
  onPage: (page: Page) => void;
  timer: Timer;
  username: string;
  onSignOut: () => void;
  onDeleteAccount: () => void;
}

export default function Header({ page, onPage, timer, username, onSignOut, onDeleteAccount }: Props) {
  const [sure, setSure] = useState(false);
  return (
    <header className="bar">
      <span className="brand">StudyHub</span>
      <nav aria-label="Pages">
        {PAGES.map((p) => (
          <button key={p.id} aria-current={page === p.id ? 'page' : undefined} onClick={() => onPage(p.id)}>
            {p.label}
            {p.id === 'timer' && timer.running && <span className="running">{timer.clock}</span>}
          </button>
        ))}
      </nav>
      <details className="account" onToggle={() => setSure(false)}>
        <summary>{username}</summary>
        <div>
          <button onClick={onSignOut}>Sign out</button>
          {sure
            ? <button className="danger" onClick={onDeleteAccount}>Yes, delete everything</button>
            : <button className="danger" onClick={() => setSure(true)}>Delete my account</button>}
        </div>
      </details>
    </header>
  );
}
