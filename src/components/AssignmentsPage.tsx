import { useState } from 'react';
import { Plus, CheckCircle2, Circle, Edit2, Trash2, Calendar } from 'lucide-react';
import { Assignment, Course } from '../types';

interface AssignmentsPageProps {
  assignments: Assignment[];
  courses: Course[];
  onAddAssignment: (assignment: Omit<Assignment, 'id'>) => void;
  onUpdateAssignment: (id: string, assignment: Omit<Assignment, 'id'>) => void;
  onDeleteAssignment: (id: string) => void;
  onToggleComplete: (id: string) => void;
}

export default function AssignmentsPage({
  assignments,
  courses,
  onAddAssignment,
  onUpdateAssignment,
  onDeleteAssignment,
  onToggleComplete,
}: AssignmentsPageProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    courseId: '',
    dueDate: '',
    completed: false,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.courseId || !formData.dueDate) return;

    if (editingId) {
      onUpdateAssignment(editingId, formData);
      setEditingId(null);
    } else {
      onAddAssignment(formData);
    }

    setFormData({ name: '', courseId: '', dueDate: '', completed: false });
    setIsAdding(false);
  };

  const handleEdit = (assignment: Assignment) => {
    setFormData({
      name: assignment.name,
      courseId: assignment.courseId,
      dueDate: assignment.dueDate,
      completed: assignment.completed,
    });
    setEditingId(assignment.id);
    setIsAdding(true);
  };

  const handleCancel = () => {
    setFormData({ name: '', courseId: '', dueDate: '', completed: false });
    setEditingId(null);
    setIsAdding(false);
  };

  const getCourseName = (courseId: string) => {
    return courses.find((c) => c.id === courseId)?.name || 'Unknown';
  };

  const sortedAssignments = [...assignments].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
  });

  return (
    <div className="p-4 lg:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-3xl font-bold text-gray-800">Assignments</h2>
          <button
            onClick={() => setIsAdding(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus size={20} />
            <span className="hidden sm:inline">Add Assignment</span>
          </button>
        </div>

        {isAdding && (
          <form onSubmit={handleSubmit} className="bg-white rounded-lg shadow-sm p-6 mb-6">
            <h3 className="text-lg font-semibold mb-4">
              {editingId ? 'Edit Assignment' : 'New Assignment'}
            </h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Task Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="e.g., Chapter 5 homework"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Course *</label>
                <select
                  value={formData.courseId}
                  onChange={(e) => setFormData({ ...formData, courseId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                >
                  <option value="">Select a course</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Due Date *</label>
                <input
                  type="date"
                  value={formData.dueDate}
                  onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  required
                />
              </div>
            </div>
            <div className="flex gap-3 mt-6">
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                {editingId ? 'Update' : 'Add'}
              </button>
              <button
                type="button"
                onClick={handleCancel}
                className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {courses.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm p-8 text-center">
            <p className="text-gray-600">Add some courses first to create assignments.</p>
          </div>
        ) : assignments.length === 0 ? (
          <div className="bg-white rounded-lg shadow-sm p-8 text-center">
            <p className="text-gray-600">No assignments yet. Add your first assignment!</p>
          </div>
        ) : (
          <div className="space-y-3">
            {sortedAssignments.map((assignment) => (
              <div
                key={assignment.id}
                className={`bg-white rounded-lg shadow-sm p-4 flex items-start gap-4 hover:shadow-md transition-shadow ${
                  assignment.completed ? 'opacity-60' : ''
                }`}
              >
                <button
                  onClick={() => onToggleComplete(assignment.id)}
                  className="mt-1 flex-shrink-0"
                >
                  {assignment.completed ? (
                    <CheckCircle2 size={20} className="text-green-600" />
                  ) : (
                    <Circle size={20} className="text-gray-400 hover:text-blue-600 transition-colors" />
                  )}
                </button>

                <div className="flex-1 min-w-0">
                  <h3
                    className={`font-semibold text-gray-800 mb-1 ${
                      assignment.completed ? 'line-through' : ''
                    }`}
                  >
                    {assignment.name}
                  </h3>
                  <div className="flex flex-wrap gap-3 text-sm">
                    <span className="text-gray-600">{getCourseName(assignment.courseId)}</span>
                    <span className="flex items-center gap-1 text-gray-600">
                      <Calendar size={14} />
                      {new Date(assignment.dueDate).toLocaleDateString()}
                    </span>
                  </div>
                </div>

                <div className="flex gap-2 flex-shrink-0">
                  <button
                    onClick={() => handleEdit(assignment)}
                    className="p-1 text-gray-600 hover:text-blue-600 transition-colors"
                  >
                    <Edit2 size={18} />
                  </button>
                  <button
                    onClick={() => onDeleteAssignment(assignment.id)}
                    className="p-1 text-gray-600 hover:text-red-600 transition-colors"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
