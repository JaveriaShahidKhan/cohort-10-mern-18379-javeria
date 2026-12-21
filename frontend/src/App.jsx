import { Suspense, lazy } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import Loader from "./components/Loader";
import ProtectedLayout from "./components/ProtectedLayout";
import { AuthProvider } from "./context/AuthContext";
import AllNotes from "./pages/AllNotes";
import Archive from "./pages/Archive";
import Calendar from "./pages/Calendar";
import Dashboard from "./pages/Dashboard";
import Favorites from "./pages/Favorites";
import Productivity from "./pages/Productivity";
import Reminders from "./pages/Reminders";
import ForgotPassword from "./pages/ForgotPassword";
import Login from "./pages/Login";
import NotFound from "./pages/NotFound";
import Profile from "./pages/Profile";
import Recent from "./pages/Recent";
import ResetPassword from "./pages/ResetPassword";
import Signup from "./pages/Signup";
import Trash from "./pages/Trash";
import Tags from "./pages/Tags";

// The editor pulls in TipTap, so it is only downloaded when a note is opened.
const NoteEditorPage = lazy(() => import("./pages/NoteEditorPage"));

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Suspense fallback={<Loader label="Loading the editor..." />}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/forgot-password" element={<ForgotPassword />} />
            <Route path="/reset-password" element={<ResetPassword />} />

            <Route element={<ProtectedLayout />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/notes" element={<AllNotes />} />
              <Route path="/favorites" element={<Favorites />} />
              <Route path="/recent" element={<Recent />} />
              <Route path="/tags" element={<Tags />} />
              <Route path="/archive" element={<Archive />} />
              <Route path="/trash" element={<Trash />} />
              <Route path="/calendar" element={<Calendar />} />
              <Route path="/reminders" element={<Reminders />} />
              <Route path="/productivity" element={<Productivity />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/notes/new" element={<NoteEditorPage />} />
              <Route path="/notes/:id" element={<NoteEditorPage />} />
            </Route>

            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  );
}
