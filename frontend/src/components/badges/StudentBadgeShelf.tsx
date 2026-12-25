import React, { useEffect, useState } from 'react';
import { getBadgeAwards } from '../../api/badges.api';
import { getMyBadges, getStudentBadges } from '../../api/portal.api';
import type { BadgeAward } from '../../api/types';
import BadgeShelf from './BadgeShelf';

interface Props {
  /** Ignored for source="me". */
  studentId?: string;
  /** portal = family view of a student, admin = staff view, me = the logged-in parent / instructor. */
  source: 'portal' | 'admin' | 'me';
  title?: string;
  emptyText?: string;
  /** Render nothing while there are no awards. */
  hideWhenEmpty?: boolean;
}

const StudentBadgeShelf: React.FC<Props> = ({ studentId = '', source, title, emptyText, hideWhenEmpty }) => {
  const [awards, setAwards] = useState<BadgeAward[] | null>(null);

  useEffect(() => {
    let alive = true;
    (source === 'me'
      ? getMyBadges()
      : source === 'portal'
        ? getStudentBadges(studentId)
        : getBadgeAwards({ studentId }))
      .then((a) => alive && setAwards(a))
      .catch(() => alive && setAwards([]));
    return () => {
      alive = false;
    };
  }, [studentId, source]);

  if (!awards || (hideWhenEmpty && awards.length === 0)) return null;
  return (
    <BadgeShelf
      awards={awards}
      title={title}
      emptyText={emptyText}
      certificateSource={source === 'admin' ? 'admin' : 'portal'}
      hideEmptySections={hideWhenEmpty}
    />
  );
};

export default StudentBadgeShelf;
