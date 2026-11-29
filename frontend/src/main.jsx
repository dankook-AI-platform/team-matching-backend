import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import 'pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css';
import App from './app/App';
import MockAuthProvider from './app/MockAuthProvider';
import MockCourseMembershipProvider from './mocks/MockCourseMembershipProvider';
import MockPersonalScheduleProvider from './mocks/MockPersonalScheduleProvider';
import MockProjectParticipationProvider from './mocks/MockProjectParticipationProvider';
import MockTimetableProvider from './mocks/MockTimetableProvider';
import './styles/tokens.css';
import './styles/global.css';
import './styles/landing.css';
import './styles/auth.css';
import './styles/app-layout.css';
import './styles/dashboard.css';
import './styles/weekly-timetable.css';
import './styles/timetable-registration.css';
import './styles/timetable-review.css';
import './styles/my-timetable.css';
import './styles/personal-schedule.css';
import './styles/courses.css';
import './styles/projects.css';
import './styles/admin.css';
import './styles/matching.css';
import './styles/team-account.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <MockAuthProvider>
        <MockTimetableProvider>
          <MockPersonalScheduleProvider>
            <MockCourseMembershipProvider>
              <MockProjectParticipationProvider>
                <App />
              </MockProjectParticipationProvider>
            </MockCourseMembershipProvider>
          </MockPersonalScheduleProvider>
        </MockTimetableProvider>
      </MockAuthProvider>
    </BrowserRouter>
  </StrictMode>,
);
