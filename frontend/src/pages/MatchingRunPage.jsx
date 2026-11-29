import { Navigate, useParams } from 'react-router';
import { useMockAuth } from '../app/MockAuthProvider';
import { AdminAccessMessage, projectPath } from '../components/admin/AdminPanels';
import AdminLayout from '../layouts/AdminLayout';
import AppLayout from '../layouts/AppLayout';
import { canOpenMockCourse } from '../mocks/auth';
import { useManagedMockCourses } from '../mocks/useManagedMockCourses';

export default function MatchingRunPage() {
  const { user } = useMockAuth();
  const { runId } = useParams();
  const { courses } = useManagedMockCourses();
  if (!canOpenMockCourse(user)) {
    return (
      <AppLayout>
        <AdminAccessMessage to="/my-projects" backLabel="내 팀플">
          매칭 작업의 편성안은 팀플 운영 권한이 있는 계정에서 확인할 수 있습니다.
        </AdminAccessMessage>
      </AppLayout>
    );
  }

  for (const { section, projects } of courses) {
    const project = projects.find(({ runs }) => runs.some(({ id }) => String(id) === runId));
    if (project) return <Navigate to={projectPath(section.id, project.id) + '/results?run=' + runId} replace />;
  }
  return (
    <AdminLayout>
      <AdminAccessMessage title="매칭 작업을 볼 수 없습니다" to="/admin/results" backLabel="매칭 결과">
        관리 중인 팀플의 매칭 작업을 선택해 주세요.
      </AdminAccessMessage>
    </AdminLayout>
  );
}
