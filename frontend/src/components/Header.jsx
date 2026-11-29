import { Bell, ChevronDown, CircleUserRound, LogOut } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useMockAuth, useMockLogout } from '../app/MockAuthProvider';
import useNotifications from '../app/useNotifications';
import { mockSemester } from '../mocks/studentDashboard';
import ServiceBrand from './ServiceBrand';

export default function Header({ homePath = '/dashboard', profilePath = '/mypage', roleLabel }) {
  const { user } = useMockAuth();
  const { items: notifications, unreadCount, markRead } = useNotifications();
  const handleLogout = useMockLogout();
  const [openPanel, setOpenPanel] = useState(null);
  const actionsRef = useRef(null);
  const notificationsId = useId();
  const profileId = useId();

  useEffect(() => {
    if (!openPanel) return;

    function closeOnOutsideClick(event) {
      if (!actionsRef.current?.contains(event.target)) setOpenPanel(null);
    }

    document.addEventListener('pointerdown', closeOnOutsideClick);
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick);
  }, [openPanel]);

  function togglePanel(panel) {
    setOpenPanel((current) => current === panel ? null : panel);
  }

  function handleActionsKeyDown(event) {
    if (event.key === 'Escape' && openPanel) {
      event.currentTarget.querySelector('button[aria-expanded="true"]')?.focus();
      setOpenPanel(null);
    }
  }

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <ServiceBrand to={homePath} />
        <div className="site-header__actions app-header__actions" ref={actionsRef} onKeyDown={handleActionsKeyDown}>
          <span className="app-header__semester">{mockSemester.label}</span>
          {roleLabel && <span className="course-status-badge">{roleLabel}</span>}
          <button
            className="button button--secondary app-header__notifications-button"
            type="button"
            aria-label={unreadCount ? '알림, 읽지 않은 알림 ' + unreadCount + '개' : '알림'}
            aria-controls={notificationsId}
            aria-expanded={openPanel === 'notifications'}
            onClick={() => {
              togglePanel('notifications');
              if (openPanel !== 'notifications') markRead();
            }}
          >
            <Bell size={18} aria-hidden="true" />
            {unreadCount > 0 && <span className="app-header__badge" aria-hidden="true">{unreadCount}</span>}
          </button>
          <div
            className="app-header__popover app-header__notifications"
            id={notificationsId}
            hidden={openPanel !== 'notifications'}
          >
            <strong>알림</strong>
            {notifications.length ? (
              <ul>
                {notifications.map(({ link, message, unread }) => (
                  <li key={link + message} data-unread={unread ? '' : undefined}>
                    <Link to={link} onClick={() => setOpenPanel(null)}>{message}</Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p>새 알림이 없습니다.</p>
            )}
          </div>
          <button
            className="button button--secondary app-header__profile-button"
            type="button"
            aria-controls={profileId}
            aria-expanded={openPanel === 'profile'}
            onClick={() => togglePanel('profile')}
          >
            <CircleUserRound size={20} aria-hidden="true" />
            <span className="app-header__profile-name" title={user.name}>{user.name}</span>
            <ChevronDown size={16} aria-hidden="true" />
          </button>
          <div className="app-header__popover" id={profileId} hidden={openPanel !== 'profile'}>
            <Link className="app-header__menu-item" to={profilePath} onClick={() => setOpenPanel(null)}>
              <CircleUserRound size={17} aria-hidden="true" />
              마이페이지
            </Link>
            <button className="app-header__menu-item" type="button" onClick={handleLogout}>
              <LogOut size={17} aria-hidden="true" />
              로그아웃
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
