import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useMockAuth } from '../app/MockAuthProvider';
import AuthField from '../components/AuthField';
import PageFrame from '../components/PageFrame';

export default function LoginPage() {
  const { login } = useMockAuth();
  const { state } = useLocation();
  const [errors, setErrors] = useState({});

  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const { email, password } = Object.fromEntries(new FormData(form));
    const nextErrors = {};

    if (!email.trim()) {
      nextErrors.email = '이메일을 입력해 주세요.';
    } else if (form.elements.email.validity.typeMismatch) {
      nextErrors.email = '올바른 이메일 주소를 입력해 주세요.';
    }

    if (!password.trim()) nextErrors.password = '비밀번호를 입력해 주세요.';

    const firstInvalidField = Object.keys(nextErrors)[0];
    if (firstInvalidField) {
      setErrors(nextErrors);
      form.elements.namedItem(firstInvalidField).focus();
      return;
    }

    setSubmitting(true);
    const result = await login({ email, password });
    setSubmitting(false);
    if (result.error) setErrors({ credentials: result.error });
  }

  return (
    <div className="auth-panel">
      <PageFrame title="로그인">
        <p className="auth-intro">이메일과 비밀번호로 로그인해 대시보드로 이동하세요.</p>
        <form className="auth-form" noValidate onSubmit={handleSubmit}>
          <AuthField
            label="이메일"
            name="email"
            type="email"
            autoComplete="username"
            defaultValue={state?.registeredEmail}
            error={errors.email}
          />
          <AuthField
            label="비밀번호"
            name="password"
            type="password"
            autoComplete="current-password"
            error={errors.password}
          />
          {errors.credentials && (
            <p className="auth-error" role="alert">{errors.credentials}</p>
          )}
          <button className="button" type="submit" disabled={submitting}>{submitting ? '로그인 중…' : '로그인'}</button>
        </form>
        <div className="auth-links">
          <Link to="/signup">회원가입</Link>
          <Link to="/">메인으로</Link>
        </div>
      </PageFrame>
    </div>
  );
}
