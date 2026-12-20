import { Outlet } from "react-router-dom";
import ProtectedRoute from "./ProtectedRoute";
import Sidebar from "./Sidebar";
import AppHeader from "./AppHeader";

// Every signed-in page shares the sidebar shell and the single global top bar;
// ProtectedRoute guards the whole branch, so the public auth pages never get them.
export default function ProtectedLayout() {
  return (
    <ProtectedRoute>
      <div className="app-shell">
        <Sidebar />
        <div className="app-content">
          <AppHeader />
          <Outlet />
        </div>
      </div>
    </ProtectedRoute>
  );
}
