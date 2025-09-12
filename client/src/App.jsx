import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Layout from "./layouts/Layout.jsx";
import ServersPage from "./pages/ServersPage.jsx";
import ContainersPage from "./pages/ContainersPage.jsx";
import MonitoringPage from "./pages/MonitoringPage.jsx";
import Loginstatus from "./components/Loginstatus.jsx";
import ApexChart from "./components/Loginlog.jsx";

import ProtectedRoute from "./components/ProtectedRoute.jsx";
import Login from "./pages/Authentication/LoginPage.jsx";
import ForgotPassword from "./pages/Authentication/ForgotPasswordPage.jsx";
import VerifyOtp from "./pages/Authentication/VerifyOtp.jsx";
import ResetPassword from "./pages/Authentication/ResetPassword.jsx";

function App() {
  return (
    <Router>
      <Routes>
        {/* Public route */}
        <Route path="/" element={<Login />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/verify-otp" element={<VerifyOtp />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        {/* Protected routes */}
        {/* Protected routes with Layout */}
        <Route
          path="/dashboard"
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={<ServersPage />} />
          <Route path="containers/:serverId" element={<ContainersPage />} />
          <Route path="monitoring/:containerId" element={<MonitoringPage />} />
          <Route path="loginstatus" element={<Loginstatus />} />
          <Route path="loginstatus/Loginlog" element={<ApexChart />} />
        </Route>

      </Routes>
    </Router>
  );
}

export default App;
