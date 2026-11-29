import { Check } from 'lucide-react';

const steps = ['이미지 업로드', 'AI 인식', '결과 확인', '등록 완료'];

export function ProgressStepper({ currentStep, labels, label }) {
  return (
    <ol className="card registration-stepper" aria-label={label} role="list">
      {labels.map((step, index) => {
        const number = index + 1;
        const complete = number < currentStep;
        const current = number === currentStep;

        return (
          <li
            key={step}
            className="registration-stepper__step"
            data-state={complete ? 'complete' : current ? 'current' : 'upcoming'}
            aria-current={current ? 'step' : undefined}
          >
            <span className="registration-stepper__marker" aria-hidden="true">
              {complete ? <Check size={17} /> : number}
            </span>
            <span>{step}{complete && <span className="registration-stepper__sr-only"> 완료</span>}</span>
          </li>
        );
      })}
    </ol>
  );
}

export default function RegistrationStepper({ currentStep }) {
  return <ProgressStepper currentStep={currentStep} labels={steps} label="시간표 등록 진행 단계" />;
}
