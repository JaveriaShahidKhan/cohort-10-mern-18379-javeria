import { Outlet } from "react-router-dom";
import ProtectedRoute from "./ProtectedRoute";
import Sidebar from "./Sidebar";
import { NotificationsProvider } from "../context/NotificationsContext";

// Every signed-in page shares the sidebar shell; ProtectedRoute guards the whole
// branch, so the public auth pages never get the authenticated sidebar or bell.
export default function ProtectedLayout() {
  return (
    <ProtectedRoute>
      <NotificationsProvider>
        <div className="app-shell">
          <Sidebar />
          <div className="app-content">
            <Outlet />
          </div>
        </div>
      </NotificationsProvider>
    </ProtectedRoute>
  );
}
