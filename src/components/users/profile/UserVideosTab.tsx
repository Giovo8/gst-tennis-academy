'use client';

import ActivityListRow from '@/components/users/profile/ActivityListRow';
import type { UserVideo } from '@/lib/users/userActivity';

/** Video-lezioni assegnate all'utente, dalla più recente. */
export default function UserVideosTab({ videos }: { videos: UserVideo[] }) {
  return (
    <div className="space-y-2">
      {videos.map((video) => (
        <ActivityListRow
          key={video.id}
          href={`/dashboard/admin/video-lessons/${video.id}`}
          title={video.title}
          subtitle={video.category}
          label="Assegnato"
          date={video.assignedAt}
        />
      ))}
    </div>
  );
}
