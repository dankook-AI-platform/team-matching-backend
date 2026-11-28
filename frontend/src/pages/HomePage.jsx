import { Link } from 'react-router';
import { useMockAuth } from '../app/MockAuthProvider';
import { landingFeatures, landingIntro, landingSteps } from '../config/landingContent';

export default function HomePage() {
  const { user } = useMockAuth();

  return (
    <div className="landing">
      <section className="landing-hero" aria-labelledby="landing-title">
        <p className="landing-hero__intro">{landingIntro.intro}</p>
        <h1 id="landing-title">{landingIntro.title}</h1>
        <p className="landing-hero__description">{landingIntro.description}</p>
        <div className="landing-hero__actions">
          <Link className="button" to={user ? '/dashboard' : '/login'}>
            시작하기
          </Link>
          <Link className="button button--secondary" to="/projects">
            팀플 목록
          </Link>
        </div>
        <p className="landing-hero__status">{landingIntro.status}</p>
      </section>

      <section id="features" tabIndex={-1} aria-labelledby="features-title">
        <h2 id="features-title">주요 기능</h2>
        <ul className="landing-features" role="list">
          {landingFeatures.map(({ icon: Icon, title, description }) => (
            <li className="card landing-feature" key={title}>
              <span className="landing-feature__icon">
                <Icon size={22} aria-hidden="true" />
              </span>
              <h3>{title}</h3>
              <p>{description}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="how-it-works" tabIndex={-1} aria-labelledby="steps-title">
        <h2 id="steps-title">서비스 이용 방법</h2>
        <ol className="landing-steps" role="list">
          {landingSteps.map(({ title, description }, index) => (
            <li className="card landing-step" key={title}>
              <span className="landing-step__number" aria-hidden="true">
                {index + 1}
              </span>
              <h3>{title}</h3>
              <p>{description}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
