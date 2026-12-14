import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { useSession } from './lib/session';
import { Spinner, StudentLayout } from './components/Layout';
import Entry from './pages/Entry';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Lessons = lazy(() => import('./pages/Lessons'));
const LessonPage = lazy(() => import('./pages/LessonPage'));
const ExamPage = lazy(() => import('./pages/ExamPage'));
const ScorecardPage = lazy(() => import('./pages/ScorecardPage'));
const ReviewPage = lazy(() => import('./pages/ReviewPage'));
const HistoryPage = lazy(() => import('./pages/HistoryPage'));
const StaffLogin = lazy(() => import('./pages/staff/StaffLogin'));
const StaffApp = lazy(() => import('./pages/staff/StaffApp'));
const NotFound = lazy(() => import('./pages/NotFound'));

function RequireStudent({ children, bare = false }: { children: ReactNode; bare?: boolean }) {
  const { ready, user, student } = useSession();
  const location = useLocation();
  if (!ready) return <Spinner />;
  if (!user?.isAnonymous || !student) return <Navigate to="/" replace state={{ from: location.pathname }} />;
  return bare ? <>{children}</> : <StudentLayout>{children}</StudentLayout>;
}

export default function App() {
  const location = useLocation();
  return (
    <Suspense fallback={<Spinner />}>
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname.split('/').slice(0, 3).join('/')}>
          <Route path="/" element={<Entry />} />
          <Route path="/dashboard" element={<RequireStudent><Dashboard /></RequireStudent>} />
          <Route path="/lessons" element={<RequireStudent><Lessons /></RequireStudent>} />
          <Route path="/lessons/:lessonId" element={<RequireStudent><LessonPage /></RequireStudent>} />
          <Route path="/lessons/:lessonId/test" element={<RequireStudent bare><ExamPage /></RequireStudent>} />
          <Route path="/scorecard/:attemptId" element={<RequireStudent><ScorecardPage /></RequireStudent>} />
          <Route path="/scorecard/:attemptId/review" element={<RequireStudent><ReviewPage /></RequireStudent>} />
          <Route path="/history" element={<RequireStudent><HistoryPage /></RequireStudent>} />
          <Route path="/staff/login" element={<StaffLogin />} />
          <Route path="/staff/*" element={<StaffApp />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </AnimatePresence>
    </Suspense>
  );
}
