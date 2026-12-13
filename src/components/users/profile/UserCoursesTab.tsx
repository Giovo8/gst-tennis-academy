'use client';

import ActivityListRow from '@/components/users/profile/ActivityListRow';
import type { UserCourse } from '@/lib/users/userActivity';

const formatDay = (dateStr: string) =>
  new Date(`${dateStr}T12:00:00`).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' });

function courseSubtitle(course: UserCourse) {
  const parts = [
    `Presenze ${course.present}/${course.pastLessons}`,
    course.absent > 0 ? `Assenze ${course.absent}` : null,
    course.nextLesson ? `Prossima ${formatDay(course.nextLesson)}` : null,
    course.instructorName,
  ];
  return parts.filter(Boolean).join(' · ');
}

/** Corsi a cui l'utente è iscritto, con presenze e quota; apre la vista partecipante. */
export default function UserCoursesTab({
  userId,
  courses,
}: {
  userId: string;
  courses: UserCourse[];
}) {
  return (
    <div className="space-y-2">
      {courses.map((course) => {
        const ended = !course.nextLesson;
        const fee =
          course.fee != null
            ? course.fee.toLocaleString('it-IT', { style: 'currency', currency: 'EUR' })
            : null;
        return (
          <ActivityListRow
            key={course.id}
            href={`/dashboard/admin/corsi/${course.id}/partecipanti/${userId}`}
            title={course.name}
            subtitle={courseSubtitle(course)}
            label={[ended ? 'Concluso' : 'In corso', fee].filter(Boolean).join(' · ')}
            date={course.nextLesson ?? course.endDate}
            muted={ended}
          />
        );
      })}
    </div>
  );
}
