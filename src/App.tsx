import { useState } from 'react';
import Sidebar from './components/Sidebar';
import TodayPage from './components/TodayPage';
import CoursesPage from './components/CoursesPage';
import AssignmentsPage from './components/AssignmentsPage';
import TimerPage from './components/TimerPage';
import { useLocalStorage } from './hooks/useLocalStorage';
import { Page, Course, Assignment } from './types';

function App() {
  const [currentPage, setCurrentPage] = useState<Page>('today');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [courses, setCourses] = useLocalStorage<Course[]>('studyhub_courses', []);
  const [assignments, setAssignments] = useLocalStorage<Assignment[]>('studyhub_assignments', []);

  const handleAddCourse = (courseData: Omit<Course, 'id'>) => {
    const newCourse: Course = {
      ...courseData,
      id: crypto.randomUUID(),
    };
    setCourses([...courses, newCourse]);
  };

  const handleUpdateCourse = (id: string, courseData: Omit<Course, 'id'>) => {
    setCourses(courses.map((c) => (c.id === id ? { ...courseData, id } : c)));
  };

  const handleDeleteCourse = (id: string) => {
    setCourses(courses.filter((c) => c.id !== id));
    setAssignments(assignments.filter((a) => a.courseId !== id));
  };

  const handleAddAssignment = (assignmentData: Omit<Assignment, 'id'>) => {
    const newAssignment: Assignment = {
      ...assignmentData,
      id: crypto.randomUUID(),
    };
    setAssignments([...assignments, newAssignment]);
  };

  const handleUpdateAssignment = (id: string, assignmentData: Omit<Assignment, 'id'>) => {
    setAssignments(assignments.map((a) => (a.id === id ? { ...assignmentData, id } : a)));
  };

  const handleDeleteAssignment = (id: string) => {
    setAssignments(assignments.filter((a) => a.id !== id));
  };

  const handleToggleComplete = (id: string) => {
    setAssignments(
      assignments.map((a) => (a.id === id ? { ...a, completed: !a.completed } : a))
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <Sidebar
        currentPage={currentPage}
        onPageChange={setCurrentPage}
        isOpen={isSidebarOpen}
        onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
      />

      <main className="flex-1 overflow-auto">
        {currentPage === 'today' && (
          <TodayPage
            assignments={assignments}
            courses={courses}
            onToggleComplete={handleToggleComplete}
          />
        )}
        {currentPage === 'courses' && (
          <CoursesPage
            courses={courses}
            onAddCourse={handleAddCourse}
            onUpdateCourse={handleUpdateCourse}
            onDeleteCourse={handleDeleteCourse}
          />
        )}
        {currentPage === 'assignments' && (
          <AssignmentsPage
            assignments={assignments}
            courses={courses}
            onAddAssignment={handleAddAssignment}
            onUpdateAssignment={handleUpdateAssignment}
            onDeleteAssignment={handleDeleteAssignment}
            onToggleComplete={handleToggleComplete}
          />
        )}
        {currentPage === 'timer' && <TimerPage />}
      </main>
    </div>
  );
}

export default App;
