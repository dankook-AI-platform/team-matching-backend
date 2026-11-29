import { Navigate, useLocation } from 'react-router';

export default function LoginRedirect() {
  const { pathname, search, hash } = useLocation();
  return <Navigate to="/login" replace state={{ from: { pathname, search, hash } }} />;
}
