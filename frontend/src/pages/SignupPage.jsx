import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useMockAuth } from '../app/MockAuthProvider';
import AuthField from '../components/AuthField';
import PageFrame from '../components/PageFrame';

export default function SignupPage() {
  const { signup } = useMockAuth();
  const navigate = useNavigate();
  const [errors, setErrors] = useState({});

  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const { name, email, password, passwordConfirmation } = Object.fromEntries(new FormData(form));
    const nextErrors = {};

    if (!name.trim()) nextErrors.name = '이름을 입력해 주세요.';

    if (!email.trim()) {
      nextErrors.email = '이메일을 입력해 주세요.';
    } else if (form.elements.email.validity.typeMismatch) {
      nextErrors.email = '올바른 이메일 주소를 입력해 주세요.';
    }

    if (!password.trim()) nextErrors.password = '비밀번호를 입력해 주세요.';

    if (!passwordConfirmation.trim()) {
      nextErrors.passwordConfirmation = '비밀번호를 한 번 더 입력해 주세요.';
    } else if (password.trim() && password !== passwordConfirmation) {
      nextErrors.passwordConfirmation = '비밀번호가 일치하지 않습니다.';
    }

    const firstInvalidField = Object.keys(nextErrors)[0];
    if (firstInvalidField) {
      setErrors(nextErrors);
      form.elements.namedItem(firstInvalidField).focus();
      return;
    }

    setSubmitting(true);
    const result = await signup({ email, password, options: { data: { name: name.trim() } } });
    setSubmitting(false);
    if (result.error) {
      setErrors({ email: result.error });
      form.elements.email.focus();
      return;
    }

    navigate('/login', { replace: true, state: { registeredEmail: email.trim() } });
  }

  return (
    <div className="auth-panel">
      <PageFrame title="회원가입">
        <p className="auth-intro">가입 후 이메일 인증이 필요할 수 있습니다. 메일함을 확인한 뒤 로그인해 주세요.</p>
        <form className="auth-form" noValidate onSubmit={handleSubmit}>
          <AuthField label="이름" name="name" autoComplete="name" maxLength={100} error={errors.name} />
          <AuthField label="이메일" name="email" type="email" autoComplete="email" error={errors.email} />
          <AuthField
            label="비밀번호"
            name="password"
            type="password"
            autoComplete="new-password"
            error={errors.password}
          />
          <AuthField
            label="비밀번호 확인"
            name="passwordConfirmation"
            type="password"
            autoComplete="new-password"
            error={errors.passwordConfirmation}
          />
          <button className="button" type="submit" disabled={submitting}>{submitting ? '가입 중…' : '회원가입'}</button>
        </form>
        <div className="auth-links">
          <Link to="/login">로그인</Link>
        </div>
      </PageFrame>
    </div>
  );
}
