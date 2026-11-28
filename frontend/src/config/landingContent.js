import { BookOpen, CalendarClock, ScanLine, UsersRound } from 'lucide-react';

export const landingIntro = {
  intro: '대학생을 위한 AI 기반 팀플 매칭 플랫폼',
  title: '시간표는 맞추고, 팀플은 더 편하게.',
  description: 'AI로 시간표를 등록하고 같은 수업을 듣는 팀원들과 모두가 함께할 수 있는 회의시간을 찾아보세요.',
  status: 'AI 시간표 인식, 수업 참여, 팀 매칭과 회의시간 추천은 준비 중입니다.',
};

export const landingFeatures = [
  {
    icon: ScanLine,
    title: 'AI 시간표 인식',
    description: '시간표 이미지 한 장으로 간편하게 시간표를 등록하세요.',
  },
  {
    icon: BookOpen,
    title: '수업·분반 기반 참여',
    description: '초대 코드로 수업에 참여하고 해당 수업의 팀플을 확인하세요.',
  },
  {
    icon: UsersRound,
    title: '최적의 팀 매칭',
    description: '모집형·자동형 매칭을 통해 공통 가용시간을 고려한 팀을 구성하세요.',
  },
  {
    icon: CalendarClock,
    title: '회의시간 추천',
    description: '팀원 모두가 참여할 수 있는 회의시간을 확인하세요.',
  },
];

export const landingSteps = [
  { title: '회원가입 및 로그인', description: '서비스에 가입하고 로그인한다.' },
  {
    title: '시간표 등록',
    description: '시간표 이미지를 업로드하고 AI 인식 결과를 확인 및 수정한다.',
  },
  { title: '수업 참여', description: '초대 코드를 통해 해당 수업·분반에 참여한다.' },
  {
    title: '팀 매칭',
    description: '수업별 팀플에 참여하고 모집형 또는 자동형 매칭을 진행한다.',
  },
  {
    title: '회의시간 확인',
    description: '매칭 결과가 확정되면 소속 팀과 추천 회의시간을 확인한다.',
  },
];
