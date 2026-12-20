import { Outlet } from "react-router-dom";
import ProtectedRoute from "./ProtectedRoute";
import Sidebar from "./Sidebar";

// Every signed-in page shares the sidebar shell; ProtectedRoute guards the whole
// branch, so the public auth pages never get the authenticated sidebar.
export default function ProtectedLayout() {
  return (
    <ProtectedRoute>
      <div className="app-shell">
        <Sidebar />
        <div className="app-content">
          <Outlet />
        </div>
      </div>
    </ProtectedRoute>
  );
}
