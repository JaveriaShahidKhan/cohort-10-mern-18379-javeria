import { Outlet } from "react-router-dom";
import ProtectedRoute from "./ProtectedRoute";
import Sidebar from "./Sidebar";
import AppHeader from "./AppHeader";
import { NotificationsProvider } from "../context/NotificationsContext";

// Every signed-in page shares the sidebar shell, the global top bar and the
// notifications context; auth pages live outside ProtectedRoute.
export default function ProtectedLayout() {
  return (
    <ProtectedRoute>
      <NotificationsProvider>
        <div className="app-shell">
          <Sidebar />
          <div className="app-content">
            <AppHeader />
            <Outlet />
          </div>
        </div>
      </NotificationsProvider>
    </ProtectedRoute>
  );
}
