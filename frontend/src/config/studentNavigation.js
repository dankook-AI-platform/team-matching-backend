import {
  BookOpen,
  CalendarClock,
  CalendarDays,
  CircleUserRound,
  ClipboardList,
  Clock3,
  DoorOpen,
  GraduationCap,
  House,
  Settings,
  UsersRound,
} from 'lucide-react';

export const studentNavigation = [
  {
    id: 'home',
    links: [{ to: '/dashboard', label: '홈', icon: House }],
  },
  {
    id: 'time',
    title: '시간 관리',
    icon: Clock3,
    links: [
      { to: '/timetable', label: '내 시간표', icon: CalendarDays, relatedPaths: ['/timetable/*'] },
      { to: '/busy-intervals', label: '개인 일정', icon: CalendarClock },
    ],
  },
  {
    id: 'coursework',
    title: '수업 및 팀플',
    icon: GraduationCap,
    links: [
      { to: '/courses', label: '내 수업', icon: BookOpen, relatedPaths: ['/courses/:sectionId'] },
      { to: '/courses/join', label: '수업 참여', icon: DoorOpen },
      {
        to: '/my-projects',
        label: '내 팀플',
        icon: ClipboardList,
        relatedPaths: ['/projects', '/projects/:projectId', '/matching-runs/:runId'],
      },
      { to: '/teams', label: '내 팀', icon: UsersRound, relatedPaths: ['/teams/:teamId', '/projects/:projectId/teams'] },
    ],
  },
  {
    id: 'account',
    title: '계정 관리',
    icon: Settings,
    links: [{ to: '/mypage', label: '마이페이지', icon: CircleUserRound }],
  },
];
