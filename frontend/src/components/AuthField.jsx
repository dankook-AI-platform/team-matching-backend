import { useId, useState } from 'react';

export default function AuthField({ label, error, type = 'text', ...inputProps }) {
  const id = useId();
  const [showPassword, setShowPassword] = useState(false);
  const isPassword = type === 'password';

  return (
    <div className="auth-field">
      <label htmlFor={id}>{label}</label>
      <div className="auth-field__control">
        <input
          {...inputProps}
          id={id}
          type={showPassword ? 'text' : type}
          required
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        {isPassword && (
          <button
            className="button button--secondary"
            type="button"
            aria-controls={id}
            aria-label={`${label} ${showPassword ? '숨기기' : '표시'}`}
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? '숨기기' : '표시'}
          </button>
        )}
      </div>
      {error && (
        <p className="auth-error" id={`${id}-error`} role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
