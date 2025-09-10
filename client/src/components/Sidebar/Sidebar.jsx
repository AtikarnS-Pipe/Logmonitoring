import { Server, Container, Activity } from "lucide-react";

export default function Sidebar({ currentView, setCurrentView }) {
  return (
    <aside className="w-64 font-display bg-gray-800 text-white flex flex-col p-4">
      <h2 className="text-xl font-bold mb-6">Logs Monitor</h2>
      <nav className="space-y-2">
        <button
          onClick={() => setCurrentView("servers")}
          className={`w-full text-left px-3 py-2 rounded hover:bg-gray-700 transition ${
            currentView === "servers" ? "bg-gray-700" : ""
          }`}
        >
          <Server className="inline h-4 w-4 mr-2" />
          Servers
        </button>
        <button
          onClick={() => setCurrentView("containers")}
          className={`w-full text-left px-3 py-2 rounded hover:bg-gray-700 transition ${
            currentView === "containers" ? "bg-gray-700" : ""
          }`}
        >
          <Container className="inline h-4 w-4 mr-2" />
          Containers
        </button>
        <button
          onClick={() => setCurrentView("monitoring")}
          className={`w-full text-left px-3 py-2 rounded hover:bg-gray-700 transition ${
            currentView === "monitoring" ? "bg-gray-700" : ""
          }`}
        >
          <Activity className="inline h-4 w-4 mr-2" />
          Monitoring
        </button>
      </nav>
    </aside>
  );
}
