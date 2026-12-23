import type { Assignment, Course, FocusSession, New, Planner } from '../types';

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Cannot reach the StudyHub server. Check that it is running.', 0);
  }
  if (res.status === 204) return undefined as T;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(data.error ?? `The server answered ${res.status}.`, res.status);
  return data as T;
}

export interface OldData {
  courses: unknown[];
  assignments: unknown[];
}

export const api = {
  register: (username: string, password: string) => call<void>('POST', '/register', { username, password }),
  login: (username: string, password: string) => call<void>('POST', '/login', { username, password }),
  logout: () => call<void>('POST', '/logout'),
  deleteAccount: () => call<void>('DELETE', '/account'),
  planner: () => call<Planner>('GET', '/planner'),

  addCourse: (c: New<Course>) => call<Course>('POST', '/courses', c),
  editCourse: ({ id, ...c }: Course) => call<void>('PUT', `/courses/${id}`, c),
  dropCourse: (id: string) => call<void>('DELETE', `/courses/${id}`),

  addAssignment: (a: New<Assignment>) => call<Assignment>('POST', '/assignments', a),
  editAssignment: ({ id, ...a }: Assignment) => call<void>('PUT', `/assignments/${id}`, a),
  dropAssignment: (id: string) => call<void>('DELETE', `/assignments/${id}`),

  addFocus: (minutes: number, courseId: string | null) => call<FocusSession>('POST', '/focus', { minutes, courseId }),
  importOld: (old: OldData) => call<{ courses: number; assignments: number }>('POST', '/import', old),
};

// The first version of StudyHub kept everything in this browser under these keys.
const OLD_KEYS = { courses: 'studyhub_courses', assignments: 'studyhub_assignments' };

export function readOldData(): OldData | null {
  try {
    const courses = JSON.parse(localStorage.getItem(OLD_KEYS.courses) ?? '[]');
    const assignments = JSON.parse(localStorage.getItem(OLD_KEYS.assignments) ?? '[]');
    return courses.length ? { courses, assignments } : null;
  } catch {
    return null;
  }
}

export function forgetOldData() {
  localStorage.removeItem(OLD_KEYS.courses);
  localStorage.removeItem(OLD_KEYS.assignments);
}
