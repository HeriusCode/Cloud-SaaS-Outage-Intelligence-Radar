import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { MonitoringProvider } from './hooks/useMonitoring.js';
import DashboardLayout from './layouts/DashboardLayout.jsx';
import Dashboard from './pages/Dashboard.jsx';
import GlobalRadar from './pages/GlobalRadar.jsx';
import Services from './pages/Services.jsx';
import ProviderDetails from './pages/ProviderDetails.jsx';
import OutageIntelligence from './pages/OutageIntelligence.jsx';
import DependencyMap from './pages/DependencyMap.jsx';
import IncidentHistory from './pages/IncidentHistory.jsx';
import Alerts from './pages/Alerts.jsx';
import Workers from './pages/Workers.jsx';
import Settings from './pages/Settings.jsx';

export default function App() {
  return (
    <MonitoringProvider>
      <Routes>
        <Route element={<DashboardLayout />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/radar" element={<GlobalRadar />} />
          <Route path="/services" element={<Services />} />
          <Route path="/providers/:id" element={<ProviderDetails />} />
          <Route path="/incidents" element={<OutageIntelligence />} />
          <Route path="/dependencies" element={<DependencyMap />} />
          <Route path="/history" element={<IncidentHistory />} />
          <Route path="/alerts" element={<Alerts />} />
          <Route path="/workers" element={<Workers />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </MonitoringProvider>
  );
}
