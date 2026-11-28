import { mockAccount, mockCourseOperators } from './auth.js';

export const mockSections = [
  { id: 'data-structures-01', course_name: '자료구조', section_number: '01' },
  { id: 'data-structures-02', course_name: '자료구조', section_number: '02' },
  { id: 'service-design-01', course_name: '서비스 디자인', section_number: '01' },
  { id: 'data-visualization-01', course_name: '데이터 시각화', section_number: '01' },
  { id: 'writing-01', course_name: '글쓰기', section_number: '01' },
];

const [firstOperator, secondOperator] = mockCourseOperators;
export const mockCourseManagers = new Map([
  ['data-structures-01', firstOperator.email],
  ['data-structures-02', secondOperator.email],
  ['service-design-01', secondOperator.email],
  ['data-visualization-01', firstOperator.email],
  ['writing-01', secondOperator.email],
]);

export const demoCourseMembership = {
  enrollments: [
    { section_id: 'data-structures-01' },
    { section_id: 'service-design-01' },
    { section_id: 'data-visualization-01' },
  ],
  sectionLinks: [
    { entry_id: 1, section_id: 'data-structures-01' },
    { entry_id: 2, section_id: 'service-design-01' },
    { entry_id: 3, section_id: 'data-structures-01' },
    { entry_id: 4, section_id: 'service-design-01' },
    { entry_id: 5, section_id: 'data-structures-02' },
    { entry_id: 6, section_id: 'data-visualization-01' },
  ],
};

export const mockCourseInvites = new Map([
  ['DS-01', 'data-structures-01'],
  ['DS-02', 'data-structures-02'],
  ['DESIGN-01', 'service-design-01'],
  ['DATA-01', 'data-visualization-01'],
  ['WRITE-01', 'writing-01'],
  ['UNAVAILABLE-DEMO', 'unavailable-demo'],
]);

// 시연 전용 수강생. 실제 계정과 같은 수강 관계 및 시간표 조회 경로를 사용한다.
export const sampleStudents = new Map(
  ['김가람', '이서윤', '박도현', '최하늘', '정지우', '한유진', '오지민', '윤서준', '임수빈']
    .map((name, index) => {
      const sections = mockSections.filter(({ id }) =>
        ['data-structures-01', 'data-visualization-01'].includes(id) || (id === 'service-design-01' && index < 6)
      );
      return ['sample-student-' + (index + 1), {
        name,
        membership: { enrollments: sections.map(({ id }) => ({ section_id: id })), sectionLinks: [] },
        timetable: {
          entries: sections.filter(({ id }) =>
            index < 6 || (index < 8 && id !== 'service-design-01')
          ).map(({ course_name }, entryIndex) => ({
            id: entryIndex + 1, course_name,
            day: ['MON', 'TUE', 'WED'][entryIndex], start: '09:00', end: '10:30', room: null,
          })),
          share_consent: index < 8,
        },
      }];
    })
);

export const initialCourseMemberships = new Map([
  [mockAccount.email, demoCourseMembership],
  ...Array.from(sampleStudents, ([id, { membership }]) => [id, membership]),
]);
