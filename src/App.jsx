import { useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom';
import { useAppStore } from './store/useAppStore';
import LoginSignup from './pages/LoginSignup';
import RoleSelection from './pages/RoleSelection';
import MenteeDashboard from './pages/MenteeDashboard';
import ConsumerDashboard from './pages/ConsumerDashboard';
import { NotificationPopup } from './components/common/NotificationPopup';

function App() {
  const initializeConnection = useAppStore(state => state.initializeConnection);
  const initAuthListener = useAppStore(state => state.initAuthListener);

  useEffect(() => {
    // Attach auth listener for personal database syncing
    initAuthListener();
    // Try to re-attach Firebase pairing on app load if persisted
    initializeConnection();
  }, [initializeConnection, initAuthListener]);

  return (
    <Router>
      <div className="min-h-screen bg-gradient-to-br from-primary to-background text-text_primary">
        <Routes>
          <Route path="/" element={<LoginSignup />} />
          <Route path="/role-select" element={<RoleSelection />} />
          <Route path="/dashboard/mentee" element={<MenteeDashboard />} />
          <Route path="/dashboard/consumer" element={<ConsumerDashboard />} />
        </Routes>
        <NotificationPopup />
      </div>
    </Router>
  );
}

export default App;
