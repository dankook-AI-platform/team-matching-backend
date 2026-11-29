import { Navigate, Route, Routes, useLocation } from 'react-router';
import AdminLayout from '../layouts/AdminLayout';
import AppLayout from '../layouts/AppLayout';
import PublicLayout from '../layouts/PublicLayout';
import TimetableRegistrationLayout from '../layouts/TimetableRegistrationLayout';
import BusyIntervalsPage from '../pages/BusyIntervalsPage';
import CourseDetailPage from '../pages/CourseDetailPage';
import { CourseJoinPage } from '../pages/CoursePages';
import DashboardPage from '../pages/DashboardPage';
import HomePage from '../pages/HomePage';
import LoginPage from '../pages/LoginPage';
import MatchingRunPage from '../pages/MatchingRunPage';
import MyCoursesPage from '../pages/MyCoursesPage';
import MyPage from '../pages/MyPage';
import MyProjectsPage from '../pages/MyProjectsPage';
import NotFoundPage from '../pages/NotFoundPage';
import ProjectCreatePage from '../pages/ProjectCreatePage';
import ProjectDetailPage from '../pages/ProjectDetailPage';
import ProjectTeamsPage from '../pages/ProjectTeamsPage';
import ProjectsPage from '../pages/ProjectsPage';
import SignupPage from '../pages/SignupPage';
import TeamDetailPage from '../pages/TeamDetailPage';
import TimetableEditPage from '../pages/TimetableEditPage';
import TimetablePage from '../pages/TimetablePage';
import TimetableRecognitionResultPage from '../pages/TimetableRecognitionResultPage';
import TimetableRegistrationCompletePage from '../pages/TimetableRegistrationCompletePage';
import TimetableUploadPage from '../pages/TimetableUploadPage';
import { AdminCourseDetailPage, AdminSectionGuard, AdminStudentsPage } from '../pages/admin/AdminCoursePages';
import { AdminCourseCreatePage, AdminProjectCreatePage } from '../pages/admin/AdminCreatePages';
import { AdminCourseListPage, AdminDashboardPage, AdminMatchingIndexPage } from '../pages/admin/AdminOverviewPages';
import { AdminProjectDetailPage, AdminProjectGuard, AdminProjectIndexPage, AdminProjectListPage } from '../pages/admin/AdminProjectPages';
import AdminMatchingSettingsPage from '../pages/admin/AdminMatchingSettingsPage';
import { AdminMatchingResultIndexPage, AdminMatchingResultPage } from '../pages/admin/AdminMatchingResultPages';
import { getMockHomePath, getMockReturnPath } from '../mocks/auth';
import LoginRedirect from './LoginRedirect';
import { useMockAuth } from './MockAuthProvider';

export default function App() {
  const { user } = useMockAuth();
  const { state } = useLocation();
  const homePath = getMockHomePath(user);
  const redirectSignedInUser = user ? <Navigate to={getMockReturnPath(user, state?.from)} replace /> : null;

  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route index element={<HomePage />} />
        <Route path="login" element={redirectSignedInUser ?? <LoginPage />} />
        <Route path="signup" element={redirectSignedInUser ?? <SignupPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route path="admin" element={<AdminLayout />}>
        <Route index element={<AdminDashboardPage />} />
        <Route path="courses" element={<AdminCourseListPage />} />
        <Route path="courses/new" element={<AdminCourseCreatePage />} />
        <Route path="students" element={<AdminCourseListPage mode="students" />} />
        <Route path="projects" element={<AdminProjectIndexPage />} />
        <Route path="matching" element={<AdminMatchingIndexPage />} />
        <Route path="results" element={<AdminMatchingResultIndexPage />} />
        <Route path="mypage" element={<MyPage />} />
        <Route path="courses/:sectionId" element={<AdminSectionGuard />}>
          <Route index element={<AdminCourseDetailPage />} />
          <Route path="students" element={<AdminStudentsPage />} />
          <Route path="projects" element={<AdminProjectListPage />} />
          <Route path="projects/new" element={<AdminProjectCreatePage />} />
          <Route path="projects/:projectId" element={<AdminProjectGuard />}>
            <Route index element={<AdminProjectDetailPage />} />
            <Route path="matching" element={<AdminMatchingSettingsPage />} />
            <Route path="results" element={<AdminMatchingResultPage />} />
          </Route>
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      <Route path="projects/new" element={user ? <ProjectCreatePage /> : <LoginRedirect />} />
      <Route path="matching-runs/:runId" element={user ? <MatchingRunPage /> : <LoginRedirect />} />
      <Route element={!user ? <LoginRedirect /> : homePath === '/admin' ? <Navigate to={homePath} replace /> : <AppLayout />}>
        <Route path="dashboard" element={<DashboardPage />} />
        <Route path="timetable" element={<TimetablePage />} />
        <Route path="timetable/upload" element={<TimetableRegistrationLayout />}>
          <Route index element={<TimetableUploadPage />} />
          <Route path="result" element={<TimetableRecognitionResultPage />} />
          <Route path="complete" element={<TimetableRegistrationCompletePage />} />
        </Route>
        <Route path="timetable/edit" element={<TimetableEditPage />} />
        <Route path="busy-intervals" element={<BusyIntervalsPage />} />
        <Route path="courses" element={<MyCoursesPage />} />
        <Route path="courses/join" element={<CourseJoinPage />} />
        <Route path="courses/:sectionId" element={<CourseDetailPage />} />
        <Route path="projects" element={<ProjectsPage />} />
        <Route path="projects/:projectId" element={<ProjectDetailPage />} />
        <Route path="projects/:projectId/teams" element={<ProjectTeamsPage />} />
        <Route path="my-projects" element={<MyProjectsPage />} />
        <Route path="teams" element={<TeamDetailPage />} />
        <Route path="teams/:teamId" element={<TeamDetailPage />} />
        <Route path="mypage" element={<MyPage />} />
      </Route>
    </Routes>
  );
}
