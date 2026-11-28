import { Outlet } from 'react-router';
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';

export default function AppLayout({ navigation, header, children }) {
  return (
    <>
      <Header {...header} />
      <div className="container app-layout__body">
        <Sidebar groups={navigation} />
        <main>
          {children ?? <Outlet />}
        </main>
      </div>
    </>
  );
}
