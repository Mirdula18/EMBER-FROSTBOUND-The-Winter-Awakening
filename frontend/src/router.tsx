import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppLayout } from './components/AppLayout';
import { LogActivityPage } from './features/activity/LogActivityPage';
import { AuthPage } from './features/auth/AuthPage';
import { CreaturesPage } from './features/creatures/CreaturesPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { ExpeditionPage } from './features/expedition/ExpeditionPage';
import { PlayPage } from './features/expedition/PlayPage';
import { ResultsPage } from './features/expedition/ResultsPage';
import { GameHubPage } from './features/hub/GameHubPage';
import { LandingPage } from './features/landing/LandingPage';
import { MapPage } from './features/map/MapPage';
import { ProfilePage } from './features/profile/ProfilePage';
import { SetupPage } from './features/setup/SetupPage';
import { SettlementPage } from './features/settlement/SettlementPage';

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

export function Router() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/setup" element={<SetupPage />} />

        <Route path="/app" element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="log" element={<LogActivityPage />} />
          <Route path="map" element={<MapPage />} />
          <Route path="hub" element={<GameHubPage />} />
          <Route path="expedition/:missionId" element={<ExpeditionPage />} />
          <Route path="play/:missionId" element={<PlayPage />} />
          <Route path="results" element={<ResultsPage />} />
          <Route path="creatures" element={<CreaturesPage />} />
          <Route path="settlement" element={<SettlementPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
