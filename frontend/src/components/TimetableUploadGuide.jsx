const days = ['월', '화', '수', '목', '금'];
const exampleRows = [
  { time: '09:00', courses: ['자료구조', '', '자료구조', '', ''] },
  { time: '10:30', courses: ['', '글쓰기', '', '글쓰기', ''] },
  { time: '13:00', courses: ['', '', '', '', '디자인'] },
];

export default function TimetableUploadGuide() {
  return (
    <aside className="card timetable-upload-guide" aria-labelledby="upload-guide-title">
      <h2 id="upload-guide-title">시간표 업로드 안내</h2>
      <figure className="timetable-example">
        <figcaption>가상 시간표 이미지 예시</figcaption>
        <table aria-label="가상 시간표 예시">
          <thead>
            <tr>
              <th scope="col">시간</th>
              {days.map((day) => <th scope="col" key={day}>{day}</th>)}
            </tr>
          </thead>
          <tbody>
            {exampleRows.map(({ time, courses }) => (
              <tr key={time}>
                <th scope="row">{time}</th>
                {courses.map((course, index) => (
                  <td key={days[index]} className={course ? 'timetable-example__course' : undefined}>{course}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </figure>
      <ul>
        <li>시간표 전체가 보이도록 캡처하세요.</li>
        <li>과목명과 요일, 시간이 선명한 이미지를 사용하세요.</li>
        <li>지나치게 잘리거나 흐린 이미지는 피하세요.</li>
        <li>인식 결과는 반드시 확인한 뒤 저장하세요.</li>
      </ul>
    </aside>
  );
}
