export interface Course {
  id: string;
  name: string;
  teacher: string;
  onenoteLink: string;
}

export interface Assignment {
  id: string;
  name: string;
  courseId: string;
  dueDate: string;
  completed: boolean;
}

export type Page = 'today' | 'courses' | 'assignments' | 'timer';
