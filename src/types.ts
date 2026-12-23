export const COLORS = ['violet', 'teal', 'brick', 'navy', 'olive', 'plum'] as const;
export type Color = (typeof COLORS)[number];

export interface Course {
  id: string;
  name: string;
  teacher: string;
  link: string;
  color: Color;
}

export interface Assignment {
  id: string;
  name: string;
  courseId: string;
  dueDate: string; // YYYY-MM-DD, the student's own calendar day
  completed: boolean;
}

export interface FocusSession {
  id: string;
  courseId: string | null;
  minutes: number;
  finishedAt: string;
}

export interface Planner {
  username: string;
  courses: Course[];
  assignments: Assignment[];
  focus: FocusSession[];
}

export type Page = 'today' | 'assignments' | 'courses' | 'timer';
export type New<T> = Omit<T, 'id'>;
