import { Calendar, CheckCircle2, Circle } from 'lucide-react';
import { Assignment, Course } from '../types';

interface TodayPageProps {
  assignments: Assignment[];
  courses: Course[];
  onToggleComplete: (id: string) => void;
}

export default function TodayPage({ assignments, courses, onToggleComplete }: TodayPageProps) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const urgentTasks = assignments
    .filter((task) => !task.completed)
    .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
    .slice(0, 5);

  const getCourseName = (courseId: string) => {
    return courses.find((c) => c.id === courseId)?.name || 'Unknown';
  };

  const getDaysUntilDue = (dueDate: string) => {
    const due = new Date(dueDate);
    due.setHours(0, 0, 0, 0);
    const diffTime = due.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays < 0) return { text: 'Overdue', color: 'text-red-600' };
    if (diffDays === 0) return { text: 'Due today', color: 'text-orange-600' };
    if (diffDays === 1) return { text: 'Due tomorrow', color: 'text-yellow-600' };
    return { text: `Due in ${diffDays} days`, color: 'text-blue-600' };
  };

  return (
    <div className="p-4 lg:p-8">
      <div className="max-w-4xl mx-auto">
        <h2 className="text-3xl font-bold text-gray-800 mb-2">Today</h2>
        <p className="text-gray-600 mb-8">
          {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </p>

        {urgentTasks.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm p-8 text-center">
            <CheckCircle2 size={48} className="mx-auto text-green-500 mb-4" />
            <p className="text-gray-600">All caught up! No urgent tasks.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {urgentTasks.map((task) => {
              const dueInfo = getDaysUntilDue(task.dueDate);

              return (
                <div
                  key={task.id}
                  className="bg-white rounded-lg shadow-sm p-4 flex items-start gap-4 hover:shadow-md transition-shadow"
                >
                  <button
                    onClick={() => onToggleComplete(task.id)}
                    className="mt-1 flex-shrink-0"
                  >
                    <Circle size={20} className="text-gray-400 hover:text-blue-600 transition-colors" />
                  </button>

                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-gray-800 mb-1">{task.name}</h3>
                    <div className="flex flex-wrap gap-3 text-sm">
                      <span className="text-gray-600">{getCourseName(task.courseId)}</span>
                      <span className={`flex items-center gap-1 ${dueInfo.color}`}>
                        <Calendar size={14} />
                        {dueInfo.text}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
