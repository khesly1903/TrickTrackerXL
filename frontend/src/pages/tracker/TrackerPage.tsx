import PageHeader from '../../components/PageHeader';
import TrackerIndex from './index';

/** Admin + instructor: pick a class, then track each student's skills. */
export default function TrackerPage() {
  return (
    <>
      <PageHeader title="Skill tracker" subtitle="Pick a class to update its students' skills and monthly goals." />
      <TrackerIndex />
    </>
  );
}
