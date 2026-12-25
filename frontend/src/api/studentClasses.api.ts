import { getStudent } from './students.api';
import type { StudentClass } from './types';

/** A student's active enrollments, in the squadXL StudentClass shape. */
export const getEnrollments = async ({ studentId }: { studentId: string }): Promise<StudentClass[]> => {
  const student = await getStudent(studentId);
  return student.classes.map((c) => ({
    id: c.studentClassId,
    studentId,
    isActive: true,
    enrolledAt: c.enrolledAt,
    student: { id: student.id, name: student.name, surname: student.surname },
    class: { id: c.id, name: c.name },
  }));
};
