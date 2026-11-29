import { KeyRound } from 'lucide-react';
import AuthField from './AuthField';

export default function InviteCodeForm({ code, error, inputRef, reviewing, onChange, onSubmit }) {
  return (
    <section className="card course-page__panel" aria-labelledby="invite-code-title">
      <div className="course-page__heading">
        <span className="course-page__icon"><KeyRound size={20} aria-hidden="true" /></span>
        <h2 id="invite-code-title">수업 초대 코드 입력</h2>
      </div>
      <p className="registration-intro">교수자 또는 관리자에게 전달받은 코드를 입력하세요.</p>
      <form className="invite-code-form" noValidate onSubmit={onSubmit}>
        <AuthField
          ref={inputRef}
          name="inviteCode"
          label="초대 코드"
          autoComplete="off"
          spellCheck={false}
          value={code}
          error={error}
          onChange={(event) => onChange(event.target.value)}
        />
        <button type="submit" className="button" disabled={!code.trim() || reviewing}>수업 확인</button>
      </form>
    </section>
  );
}
