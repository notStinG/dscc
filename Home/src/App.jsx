import { Routes, Route, Navigate } from 'react-router-dom';
import { isLoggedIn } from './api/index.js';
import HomePage from './pages/HomePage.jsx';
import PlanPage from './pages/PlanPage.jsx';
import StatsPage from './pages/StatsPage.jsx';

import LoginPage from './pages/LoginPage.jsx';
// Pages that show a user's data: send anyone without a login token to /login.
function RequireLogin({ children }) {
  return isLoggedIn() ? children : <Navigate to="/login" replace />;
}
 

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<RequireLogin><HomePage /></RequireLogin>} />
      <Route path="/plan" element={<RequireLogin><PlanPage /></RequireLogin>} />
      <Route path="/stats" element={<RequireLogin><StatsPage /></RequireLogin>} />
      <Route path="/login" element={<LoginPage />} />
    </Routes>
  );
}
