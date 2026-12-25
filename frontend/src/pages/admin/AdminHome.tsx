import { Rocket } from 'lucide-react';
import PageHeader from '../../components/PageHeader';
import WelcomeCard from '../../components/WelcomeCard';
import { useAuth } from '../../context/AuthContext';

export default function AdminHome() {
  const { user } = useAuth();
  return (
    <>
      <PageHeader title={`Welcome, ${user?.firstName}`} subtitle={user?.academyName} />
      <WelcomeCard
        icon={<Rocket size={22} />}
        title="Your academy is ready"
        text="Classes, students, coaches and curricula will show up here as they're added."
      />
    </>
  );
}
