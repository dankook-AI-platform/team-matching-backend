import { useEffect, useState } from 'react';
import { api } from '../api/client';

const SCORES = [
  [1, '거의 기여 안 함'], [2, '조금 부족'], [3, '보통'], [4, '잘함'], [5, '매우 잘함'],
];

// 학생: 나를 뺀 팀원을 1~5점과 한 줄 코멘트로 평가한다. 저장한 평가는 진행 중·완료 후 언제든 고칠 수 있다.
export function PeerReviewPanel({ team, userId }) {
  const teammates = team.members.filter(({ user_id }) => user_id !== userId);
  const [mine, setMine] = useState(null);

  useEffect(() => {
    let active = true;
    api('GET', '/teams/' + team.id + '/reviews/mine').then((response) => {
      if (active) setMine(response.success ? Object.fromEntries(response.data.map((r) => [r.reviewee_id, r])) : {});
    });
    return () => { active = false; };
  }, [team.id]);

  if (!teammates.length) return null;
  return (
    <section className="card course-page__panel admin-stack" aria-labelledby="peer-review-title">
      <h2 id="peer-review-title">팀원 기여도 평가</h2>
      <p className="registration-intro">
        나를 뺀 팀원의 기여도를 평가해 주세요. 평가 내용은 <strong>담당 교수님만</strong> 볼 수 있고, 다른 팀원은 볼 수 없습니다.
        팀플이 끝날 때까지 언제든 고칠 수 있어요.
      </p>
      {mine === null ? <p className="registration-intro">불러오는 중…</p> : (
        <ul className="peer-reviews" role="list">
          {teammates.map((member) => (
            <PeerReviewForm key={member.user_id} teamId={team.id} member={member} saved={mine[member.user_id]} />
          ))}
        </ul>
      )}
    </section>
  );
}

function PeerReviewForm({ teamId, member, saved }) {
  const [score, setScore] = useState(saved?.score ?? 0);
  const [comment, setComment] = useState(saved?.comment ?? '');
  const [status, setStatus] = useState(saved ? 'saved' : 'empty');
  const name = 'score-' + member.user_id;

  async function submit(event) {
    event.preventDefault();
    if (!score) return;
    setStatus('saving');
    const response = await api('PUT', '/teams/' + teamId + '/reviews/' + encodeURIComponent(member.user_id), { score, comment });
    setStatus(response.success ? 'saved' : 'error');
  }

  const edit = (update) => { update(); setStatus('dirty'); };

  return (
    <li>
      <form className="peer-review" onSubmit={submit}>
        <fieldset>
          <legend><strong>{member.display_name}</strong></legend>
          <div className="peer-review__scores">
            {SCORES.map(([value, label]) => (
              <label key={value} title={label}>
                <input type="radio" name={name} value={value} checked={score === value} onChange={() => edit(() => setScore(value))} />
                <span aria-hidden="true">{value}</span>
                <span className="visually-hidden">{value}점 {label}</span>
              </label>
            ))}
            {score > 0 && <span className="peer-review__label">{SCORES[score - 1][1]}</span>}
          </div>
        </fieldset>
        <label className="visually-hidden" htmlFor={name + '-comment'}>{member.display_name} 평가 코멘트</label>
        <textarea
          id={name + '-comment'}
          rows={2}
          maxLength={500}
          placeholder="맡은 일과 기여한 점을 짧게 적어 주세요 (선택)"
          value={comment}
          onChange={(event) => edit(() => setComment(event.target.value))}
        />
        <div className="course-page__heading">
          <button className="button button--secondary" type="submit" disabled={!score || status === 'saving'}>
            {status === 'saved' ? '저장됨' : '평가 저장'}
          </button>
          {status === 'error' && <span className="registration-error" role="alert">저장하지 못했습니다. 다시 시도해 주세요.</span>}
        </div>
      </form>
    </li>
  );
}

// 담당 교수: 팀마다 팀원별 평균 점수·받은 평가 수·코멘트
export function ContributionPanel({ projectId }) {
  const [teams, setTeams] = useState(null);

  useEffect(() => {
    let active = true;
    api('GET', '/projects/' + projectId + '/contributions').then((response) => {
      if (active) setTeams(response.success ? response.data : []);
    });
    return () => { active = false; };
  }, [projectId]);

  return (
    <section className="card course-page__panel admin-stack" aria-labelledby="contribution-title">
      <h2 id="contribution-title">팀원 기여도 (교수 전용)</h2>
      <p className="registration-intro">학생들이 서로에게 남긴 평가를 모은 결과입니다. 학생에게는 보이지 않습니다.</p>
      {teams === null ? <p className="registration-intro">불러오는 중…</p> : !teams.length ? <p className="registration-intro">확정된 팀이 없습니다.</p> : teams.map((team) => (
        <div key={team.team_id} className="admin-table-scroll" tabIndex={0} role="region" aria-label={team.number + "팀 기여도 표"}>
          <h3>{team.number}팀</h3>
          <table className="admin-table">
            <thead>
              <tr><th scope="col">팀원</th><th scope="col">평균</th><th scope="col">받은 평가</th><th scope="col">코멘트</th></tr>
            </thead>
            <tbody>
              {team.members.map((m) => (
                <tr key={m.user_id}>
                  <th scope="row">{m.display_name}</th>
                  <td>{m.average == null ? '—' : m.average.toFixed(1) + ' / 5'}</td>
                  <td>{m.review_count} / {m.expected_count}</td>
                  <td>
                    {m.reviews.filter(({ comment }) => comment).map((r, index) => (
                      <p key={index} className="contribution-comment">{r.comment} <span>— {r.reviewer_name} ({r.score}점)</span></p>
                    ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </section>
  );
}
