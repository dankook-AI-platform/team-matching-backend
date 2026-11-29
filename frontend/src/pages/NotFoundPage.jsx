import { Link } from 'react-router';
import PageFrame from '../components/PageFrame';

export default function NotFoundPage() {
  return (
    <PageFrame title="페이지를 찾을 수 없습니다">
      <Link className="button" to="/">
        홈으로
      </Link>
    </PageFrame>
  );
}
