import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import { ROLE_HOME } from './utils/roles';
import RequireRole from './components/RequireRole';
import AppLayout from './layouts/AppLayout';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';
import AdminHome from './pages/admin/AdminHome';
import AcademySettings from './pages/admin/AcademySettings';
import ClassesPage from './pages/classes/ClassesPage';
import ClassDetailPage from './pages/classes/ClassDetailPage';
import StudentsPage from './pages/students/StudentsPage';
import StudentDetailPage from './pages/students/StudentDetailPage';
import InstructorsPage from './pages/instructors/InstructorsPage';
import InstructorDetailPage from './pages/instructors/InstructorDetailPage';
import CurriculaPage from './pages/curricula/CurriculaPage';
import TrackerPage from './pages/tracker/TrackerPage';
import StudentSkillsPage from './pages/student/StudentSkillsPage';

/** "/" and unknown paths: each user lands on their own portal. */
function HomeRedirect() {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  return <Navigate to={user ? ROLE_HOME[user.role] : '/login'} replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/signup" element={<SignupPage />} />

      <Route path="/admin" element={<RequireRole role="ADMIN"><AppLayout /></RequireRole>}>
        <Route index element={<AdminHome />} />
        <Route path="classes" element={<ClassesPage />} />
        <Route path="classes/:id" element={<ClassDetailPage />} />
        <Route path="students" element={<StudentsPage />} />
        <Route path="students/:id" element={<StudentDetailPage />} />
        <Route path="instructors" element={<InstructorsPage />} />
        <Route path="instructors/:id" element={<InstructorDetailPage />} />
        <Route path="tracker" element={<TrackerPage />} />
        <Route path="curricula" element={<CurriculaPage />} />
        <Route path="settings" element={<AcademySettings />} />
      </Route>

      <Route path="/coach" element={<RequireRole role="INSTRUCTOR"><AppLayout /></RequireRole>}>
        <Route index element={<Navigate to="tracker" replace />} />
        <Route path="tracker" element={<TrackerPage />} />
        <Route path="classes" element={<ClassesPage />} />
        <Route path="classes/:id" element={<ClassDetailPage />} />
      </Route>

      <Route path="/student" element={<RequireRole role="STUDENT"><AppLayout /></RequireRole>}>
        <Route index element={<StudentSkillsPage />} />
      </Route>

      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  );
}
