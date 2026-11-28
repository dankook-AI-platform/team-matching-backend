import { Link, NavLink, Outlet, useMatch, useNavigate } from 'react-router';
import { useMockAuth } from '../app/MockAuthProvider';
import ServiceBrand from '../components/ServiceBrand';

export default function PublicLayout() {
  const isLandingPage = useMatch('/') !== null;
  const { user, logout } = useMockAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate('/', { replace: true });
  }

  return (
    <>
      <header className={isLandingPage ? 'site-header site-header--landing' : 'site-header'}>
        <div className="container site-header__inner">
          <ServiceBrand to="/" />
          <nav className="site-nav" aria-label="주 메뉴">
            {isLandingPage ? (
              <>
                <a href="#features">서비스 소개</a>
                <a href="#how-it-works">이용 방법</a>
              </>
            ) : (
              <>
                <NavLink to="/projects">팀플</NavLink>
                <NavLink to="/timetable">내 시간표</NavLink>
                <NavLink to="/busy-intervals">개인 일정</NavLink>
              </>
            )}
          </nav>
          <div className="site-header__actions">
            {user ? (
              <>
                <Link className="button" to="/dashboard">대시보드</Link>
                <button className="button button--secondary" type="button" onClick={handleLogout}>
                  로그아웃
                </button>
              </>
            ) : (
              <>
                <Link className="button button--secondary" to="/login">로그인</Link>
                {isLandingPage && <Link className="button" to="/signup">회원가입</Link>}
              </>
            )}
          </div>
        </div>
      </header>
      <main className="container site-main">
        <Outlet />
      </main>
      {isLandingPage && (
        <footer className="landing-footer">
          <div className="container landing-footer__inner">
            <strong>팀플 매칭</strong>
            <p>시간표 기반 팀 매칭 및 회의시간 추천 서비스</p>
          </div>
        </footer>
      )}
    </>
  );
}
