import { BookOpen, CircleUserRound, ClipboardList, GitMerge, House, ListChecks, Plus, Settings, UsersRound } from 'lucide-react';

const projectDetails = '/admin/courses/:sectionId/projects/:projectId';

export const adminNavigation = [
  { id: 'home', links: [{ to: '/admin', label: '관리자 홈', icon: House }] },
  {
    id: 'courses', title: '수업 관리', icon: BookOpen,
    links: [
      { to: '/admin/courses', label: '내 수업 관리', icon: BookOpen, relatedPaths: ['/admin/courses/:sectionId'] },
      { to: '/admin/courses/new', label: '수업 개설', icon: Plus },
      { to: '/admin/students', label: '수강생 관리', icon: UsersRound, relatedPaths: ['/admin/courses/:sectionId/students'] },
    ],
  },
  {
    id: 'projects', title: '팀플 관리', icon: ClipboardList,
    links: [
      { to: '/admin/projects', label: '팀플 관리', icon: ClipboardList, relatedPaths: ['/admin/courses/:sectionId/projects', '/admin/courses/:sectionId/projects/new', projectDetails] },
      { to: '/admin/matching', label: '팀 매칭', icon: GitMerge, relatedPaths: [projectDetails + '/matching'] },
      { to: '/admin/results', label: '매칭 결과', icon: ListChecks, relatedPaths: [projectDetails + '/results'] },
    ],
  },
  { id: 'account', title: '계정 관리', icon: Settings, links: [{ to: '/admin/mypage', label: '마이페이지', icon: CircleUserRound }] },
];
