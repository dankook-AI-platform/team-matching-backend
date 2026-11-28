import LoginRedirect from '../app/LoginRedirect';
import { useMockAuth } from '../app/MockAuthProvider';
import { AdminAccessMessage } from '../components/admin/AdminPanels';
import { adminNavigation } from '../config/adminNavigation';
import { canOpenMockCourse } from '../mocks/auth';
import AppLayout from './AppLayout';

export default function AdminLayout({ children }) {
  const { user } = useMockAuth();
  if (!user) return <LoginRedirect />;
  if (!canOpenMockCourse(user)) {
    return (
      <AppLayout>
        <AdminAccessMessage to="/dashboard" backLabel="학생 홈으로 돌아가기">
          수업 운영 권한을 가진 시연 계정으로 로그인해 주세요.
        </AdminAccessMessage>
      </AppLayout>
    );
  }
  return (
    <AppLayout navigation={adminNavigation} header={{ homePath: '/admin', profilePath: '/admin/mypage', roleLabel: '수업 관리자' }}>
      {children}
    </AppLayout>
  );
}
