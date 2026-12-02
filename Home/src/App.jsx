import { Routes, Route } from 'react-router-dom';
import HomePage from './pages/HomePage.jsx';
import PlanPage from './pages/PlanPage.jsx';
import StatsPage from './pages/StatsPage.jsx';

import LoginPage from './pages/LoginPage.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/plan" element={<PlanPage />} />
      <Route path="/stats" element={<StatsPage />} />
      <Route path="/login" element={<LoginPage />} />
    </Routes>
  );
}
