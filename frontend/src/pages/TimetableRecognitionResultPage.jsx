import { useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router';
import CourseForm from '../components/CourseForm';
import PageFrame from '../components/PageFrame';
import RegistrationStepper from '../components/RegistrationStepper';
import ReviewCourses, { courseBlockLabel } from '../components/ReviewCourses';
import ReviewDialog from '../components/ReviewDialog';
import ReviewOriginalImage from '../components/ReviewOriginalImage';
import TimetablePreview from '../components/TimetablePreview';
import { useMockTimetable } from '../mocks/MockTimetableProvider';
import { createTimetablePayload, inspectReviewDraft, maxTimetableEntries, summarizeTimetable } from '../timetable/timetableValidation';

export default function TimetableRecognitionResultPage() {
  const { image, result, draft, dirty, updateDraft, complete } = useOutletContext();
  const { timetable, saveTimetable } = useMockTimetable();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState(null);
  const [saveError, setSaveError] = useState('');

  if (!result) {
    return (
      <PageFrame title="시간표 인식 결과 확인">
        <p>확인할 인식 결과가 없습니다. 시간표 이미지를 다시 올려 주세요.</p>
        <Link className="button" to="/timetable/upload" replace>시간표 이미지 업로드</Link>
      </PageFrame>
    );
  }

  const issues = inspectReviewDraft(draft);
  const summary = summarizeTimetable(draft);
  const attentionCount = issues.filter(({ needsAttention }) => needsAttention).length;
  const closeDialog = () => setDialog(null);

  function changeDraft(update) {
    updateDraft(update);
    setSaveError('');
    closeDialog();
  }

  function handleCourseSave(fields) {
    const editing = dialog.entry;
    if (editing) {
      changeDraft((previous) => previous.map((entry) => entry.id === editing.id
        ? { ...entry, ...fields, reviewed: Boolean(entry.original) }
        : entry));
      return;
    }
    changeDraft((previous) => [
      ...previous,
      { ...fields, id: Math.max(0, ...previous.map(({ id }) => id)) + 1, original: null, reviewed: false },
    ]);
  }

  const [saving, setSaving] = useState(false);

  async function persist() {
    if (saving) return;
    setSaving(true);
    const response = await saveTimetable(createTimetablePayload(draft, result.semester, timetable.share_consent));
    setSaving(false);
    if (!response.success) {
      closeDialog();
      setSaveError(response.error.message);
      return;
    }
    complete(summary);
    navigate('/timetable/upload/complete', { replace: true });
  }

  function handleSave() {
    if (draft.length > maxTimetableEntries || attentionCount > 0) {
      setSaveError(draft.length > maxTimetableEntries
        ? '수업 시간 블록을 ' + maxTimetableEntries + '개 이하로 줄인 뒤 저장해 주세요.'
        : '수업 목록에서 확인 필요로 표시된 ' + attentionCount + '개 시간 블록을 확인해 주세요.');
      return;
    }
    if (timetable.entries.length) {
      setDialog({ kind: 'replace' });
      return;
    }
    persist();
  }

  return (
    <div className="timetable-registration">
      <nav className="registration-breadcrumb" aria-label="현재 페이지 경로">
        <Link to="/timetable">내 시간표</Link><span aria-hidden="true">/</span>
        <Link to="/timetable/upload">시간표 등록</Link><span aria-hidden="true">/</span>
        <span aria-current="page">결과 확인</span>
      </nav>
      <PageFrame title="시간표 인식 결과 확인">
        <p className="registration-intro">원본 이미지와 비교하여 인식된 정보를 확인하고 수정해 주세요.</p>
      </PageFrame>
      <RegistrationStepper currentStep={3} />
      {dirty && <p className="review-notice" role="status">저장 전 다른 화면으로 이동하거나 이미지를 변경하면 수정 내용이 사라질 수 있습니다.</p>}
      <div className="review-columns">
        <ReviewOriginalImage image={image} />
        <ReviewCourses
          result={result}
          issues={issues}
          summary={summary}
          attentionCount={attentionCount}
          onAdd={() => setDialog({ kind: 'edit', entry: null })}
          onEdit={(entry) => setDialog({ kind: 'edit', entry })}
          onDelete={(entry) => setDialog({ kind: 'delete', entry })}
          onConfirm={(id) => changeDraft((previous) => previous.map((entry) => entry.id === id ? { ...entry, reviewed: true } : entry))}
        />
      </div>
      {saveError && <p className="registration-error" role="alert">{saveError}</p>}
      <div className="review-actions">
        <Link className="button button--secondary" to="/timetable/upload" replace>이전 단계</Link>
        <button className="button button--secondary" type="button" onClick={() => setDialog({ kind: 'preview' })}>
          시간표 미리보기
        </button>
        <button className="button" type="button" onClick={handleSave} disabled={saving}>{saving ? '저장 중…' : '확인 및 저장'}</button>
      </div>
      {dialog?.kind === 'edit' && (
        <ReviewDialog title={dialog.entry ? '수업 시간 블록 수정' : '수업 추가'} onClose={closeDialog}>
          <CourseForm entry={dialog.entry} entries={draft} onSave={handleCourseSave} onCancel={closeDialog} />
        </ReviewDialog>
      )}
      {dialog?.kind === 'delete' && (
        <ReviewDialog title="시간 블록 삭제" onClose={closeDialog}>
          <p>{courseBlockLabel(dialog.entry)} 시간 블록 하나를 삭제할까요?</p>
          <div className="review-actions">
            <button className="button button--secondary" type="button" onClick={closeDialog}>취소</button>
            <button
              className="button"
              type="button"
              onClick={() => changeDraft((previous) => previous.filter(({ id }) => id !== dialog.entry.id))}
            >
              삭제
            </button>
          </div>
        </ReviewDialog>
      )}
      {dialog?.kind === 'preview' && <TimetablePreview issues={issues} onClose={closeDialog} />}
      {dialog?.kind === 'replace' && (
        <ReviewDialog title="기존 시간표 교체" onClose={closeDialog}>
          <p>기존 시간표를 이번에 확인한 시간표로 교체할까요?</p>
          <div className="review-actions">
            <button className="button button--secondary" type="button" onClick={closeDialog}>취소</button>
            <button className="button" type="button" onClick={persist}>교체하고 저장</button>
          </div>
        </ReviewDialog>
      )}
    </div>
  );
}
