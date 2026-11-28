import { createContext, startTransition, useContext, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { mockAccount, mockCourseOperators } from '../mocks/auth';

const MockAuthContext = createContext(null);

export function useMockAuth() {
  return useContext(MockAuthContext);
}

export function useMockLogout() {
  const { logout } = useMockAuth();
  const navigate = useNavigate();
  return () => {
    startTransition(() => {
      logout();
      navigate('/', { replace: true });
    });
  };
}

export default function MockAuthProvider({ children }) {
  const accounts = useRef(new Map([mockAccount, ...mockCourseOperators].map((account) => [account.email, account])));
  const [user, setUser] = useState(null);

  function login({ email, password }) {
    const account = accounts.current.get(email.trim().toLowerCase());
    if (!account || account.password !== password) return false;

    const loggedIn = { email: account.email, name: account.name };
    setUser(loggedIn);
    return loggedIn;
  }

  function signup({ email, password, options }) {
    const normalizedEmail = email.trim().toLowerCase();
    if (accounts.current.has(normalizedEmail)) return false;

    accounts.current.set(normalizedEmail, {
      email: normalizedEmail,
      password,
      name: options.data.name,
    });
    return true;
  }

  function logout() {
    setUser(null);
  }

  return (
    <MockAuthContext.Provider value={{ user, login, signup, logout, getDisplayName: (id) => accounts.current.get(id)?.name }}>
      {children}
    </MockAuthContext.Provider>
  );
}
