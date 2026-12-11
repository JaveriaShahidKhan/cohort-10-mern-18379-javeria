import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import Loader from "./Loader";

// Sends a signed-out visitor to /login and remembers where they were going.
export default function ProtectedRoute({ children }) {
  const { token, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Loader label="Checking your session..." />;
  if (!token) return <Navigate to="/login" replace state={{ from: location.pathname }} />;

  return children;
}
