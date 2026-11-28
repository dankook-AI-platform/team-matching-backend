import { Navigate } from 'react-router';
import { useMockAuth } from '../app/MockAuthProvider';
import { AdminAccessMessage } from '../components/admin/AdminPanels';
import AppLayout from '../layouts/AppLayout';
import { canOpenMockCourse } from '../mocks/auth';

export default function ProjectCreatePage() {
  const { user } = useMockAuth();
  if (canOpenMockCourse(user)) return <Navigate to="/admin/projects?task=create" replace />;
  return (
    <AppLayout>
      <AdminAccessMessage to="/my-projects" backLabel="내 팀플">
        팀플 생성은 해당 수업의 운영 권한이 있는 계정에서 할 수 있습니다.
      </AdminAccessMessage>
    </AppLayout>
  );
}
