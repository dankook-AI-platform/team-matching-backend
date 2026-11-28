import { Link, matchPath, useLocation } from 'react-router';
import { studentNavigation } from '../config/studentNavigation';

function SidebarLink({ item: { to, label, icon: Icon }, current }) {
  return (
    <Link className="app-sidebar__link" to={to} aria-current={current}>
      <Icon size={18} aria-hidden="true" />
      {label}
    </Link>
  );
}

export default function Sidebar({ groups = studentNavigation }) {
  const { pathname } = useLocation();
  const menuLinks = groups.flatMap(({ links }) => links);
  const currentPage = menuLinks.find(({ to }) => matchPath(to, pathname));
  const currentSection = currentPage ?? menuLinks.find(({ relatedPaths }) => (
    relatedPaths?.some((pattern) => matchPath(pattern, pathname))
  ));

  return (
    <aside className="card app-sidebar">
      <nav aria-label="내부 메뉴" className="app-sidebar__nav">
        {groups.map(({ id, title, icon: Icon, links }) => (
          <div className={title ? 'app-sidebar__group' : undefined} key={id}>
            {title && (
              <p className="app-sidebar__group-title">
                <Icon size={16} aria-hidden="true" />
                {title}
              </p>
            )}
            <ul className="app-sidebar__links" role="list">
              {links.map((item) => (
                <li key={item.to}>
                  <SidebarLink
                    item={item}
                    current={item === currentPage ? 'page' : item === currentSection ? 'location' : undefined}
                  />
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  );
}
