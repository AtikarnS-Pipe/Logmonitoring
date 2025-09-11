import React from "react";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Layout from "./layouts/Layout.jsx";
import ServersPage from "./pages/ServersPage.jsx";
import ContainersPage from "./pages/ContainersPage.jsx";
import MonitoringPage from "./pages/MonitoringPage.jsx";
import Loginstatus from "./components/Loginstatus.jsx";
import ApexChart from "./components/Loginlog.jsx";

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Layout />}>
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
