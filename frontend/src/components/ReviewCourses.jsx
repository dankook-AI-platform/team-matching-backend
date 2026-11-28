import { CircleCheck, Plus, ScanLine, TriangleAlert } from 'lucide-react';
import { dayLabels } from './timetableLayout';
import { maxTimetableEntries } from '../timetable/timetableValidation';

export function courseBlockLabel(entry) {
  const course = entry.course_name || '과목명 미확인';
  const day = dayLabels[entry.day] || '요일 미확인';
  return course + ' · ' + day + ' ' + (entry.start || '시작 미확인') + '–' + (entry.end || '종료 미확인');
}

function RecognitionSummary({ summary, attentionCount, result }) {
  return (
    <div className="review-summary">
      <dl>
        <div><dt>전체 과목</dt><dd>{summary.courses}개</dd></div>
        <div><dt>수업 시간 블록</dt><dd>{summary.blocks}개</dd></div>
        <div><dt>확인 필요</dt><dd>{attentionCount}개</dd></div>
      </dl>
      {(result.semester || result.from_cache) && (
        <p className="registration-intro">
          {[result.semester && '인식된 학기 ' + result.semester, result.from_cache && '이전 인식 결과'].filter(Boolean).join(' · ')}
        </p>
      )}
      {attentionCount > 0 && (
        <p className="review-notice">
          <TriangleAlert size={17} aria-hidden="true" />
          확인이 필요한 수업 블록이 {attentionCount}개 있습니다. 저장하기 전에 확인해 주세요.
        </p>
      )}
    </div>
  );
}

function CourseCard({ issue, onEdit, onDelete, onConfirm }) {
  const { entry, fields, conflict, unconfirmed, needsAttention } = issue;
  let status = '인식 완료';
  let Icon = ScanLine;
  if (needsAttention) {
    status = '확인 필요';
    Icon = TriangleAlert;
  } else if (!entry.original) {
    status = '직접 추가';
    Icon = Plus;
  } else if (entry.reviewed) {
    status = '사용자 확인 완료';
    Icon = CircleCheck;
  }
  const label = courseBlockLabel(entry);

  return (
    <li className="review-course" data-attention={needsAttention}>
      <div className="review-heading">
        <h3>{entry.course_name || '과목명 미확인'}</h3>
        <span className="review-course__status"><Icon size={15} aria-hidden="true" />{status}</span>
      </div>
      <dl className="review-course__details">
        <div><dt>요일</dt><dd>{dayLabels[entry.day] || '미확인'}</dd></div>
        <div><dt>시작 시간</dt><dd>{entry.start || '미확인'}</dd></div>
        <div><dt>종료 시간</dt><dd>{entry.end || '미확인'}</dd></div>
        <div><dt>강의실</dt><dd>{entry.room || '미입력'}</dd></div>
      </dl>
      {(fields.length > 0 || conflict || unconfirmed) && (
        <ul className="review-course__issues">
          {fields.map((message) => <li key={message}>{message}</li>)}
          {conflict && <li>{conflict}</li>}
          {unconfirmed && <li>원본과 비교한 뒤 수업 정보를 확인해 주세요.</li>}
        </ul>
      )}
      <div className="review-actions">
        {unconfirmed && !fields.length && !conflict && (
          <button className="button button--secondary" type="button" aria-label={label + ' 확인 완료'} onClick={() => onConfirm(entry.id)}>
            확인 완료
          </button>
        )}
        <button className="button button--secondary" type="button" aria-label={label + ' 수정'} onClick={() => onEdit(entry)}>
          수정
        </button>
        <button className="button button--secondary" type="button" aria-label={label + ' 시간 블록 삭제'} onClick={() => onDelete(entry)}>
          시간 블록 삭제
        </button>
      </div>
    </li>
  );
}

export default function ReviewCourses({ result, issues, summary, attentionCount, onAdd, onEdit, onDelete, onConfirm }) {
  const limitReached = issues.length >= maxTimetableEntries;
  return (
    <section className="card review-panel" aria-labelledby="review-courses-title">
      <div className="review-heading">
        <h2 id="review-courses-title">수업 목록</h2>
        <button className="button button--secondary" type="button" onClick={onAdd} disabled={limitReached}>수업 추가</button>
      </div>
      <RecognitionSummary summary={summary} attentionCount={attentionCount} result={result} />
      {limitReached && <p className="registration-intro">수업 시간 블록은 최대 {maxTimetableEntries}개까지 등록할 수 있습니다.</p>}
      {issues.length ? (
        <ul className="review-course-list" role="list">
          {issues.map((issue) => (
            <CourseCard key={issue.entry.id} issue={issue} onEdit={onEdit} onDelete={onDelete} onConfirm={onConfirm} />
          ))}
        </ul>
      ) : (
        <p className="registration-intro">인식된 수업이 없습니다. 수업을 직접 추가할 수 있습니다.</p>
      )}
    </section>
  );
}
