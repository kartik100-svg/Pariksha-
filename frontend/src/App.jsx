import "./App.css";
import "./theme.css";
import "./modern.css";
import "./test-screen.css";
import "./interviews.css";

import { useState } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import Navbar from "./components/Navbar";
import ThemePicker from "./components/ThemePicker";
import AdminSidebar from "./components/AdminSidebar";
import ProtectedRoute from "./routes/ProtectedRoute";

import Login from "./pages/Login";
import Register from "./pages/Register";
import Dashboard from "./pages/Dashboard";
import Profile from "./pages/Profile";

import Assessment from "./pages/Assessment";
import AssessmentList from "./pages/AssessmentList";
import CreateAssessment from "./pages/CreateAssessment";
import AddQuestion from "./pages/AddQuestion";

import Interview from "./pages/Interview";
import InterviewRoomPage from "./pages/InterviewRoomPage";
import ScheduleInterview from "./pages/ScheduleInterview";
import AdminInterviews from "./pages/AdminInterviews";
import AdminDashboard from "./pages/AdminDashboard";
import Students from "./pages/Students";
import Results from "./pages/ResultsPage";
import ProctorReport from "./pages/ProctorReport";

// pages any logged-in user can open
const userRoutes = [
  ["/dashboard", Dashboard],
  ["/profile", Profile],
  ["/assessment", AssessmentList],
  ["/assessment/:id", Assessment],
  ["/interview", Interview],
  ["/interview-room/:id", InterviewRoomPage],
  ["/results", Results],
];

// teacher / admin only
const adminRoutes = [
  ["/admin", AdminDashboard],
  ["/create-assessment", CreateAssessment],
  ["/add-question", AddQuestion],
  ["/schedule-interview", ScheduleInterview],
  ["/admin-interviews", AdminInterviews],
  ["/students", Students],
  ["/proctor-report", ProctorReport],
];

function App() {
  const [darkMode, setDarkMode] = useState(true);

  return (
    <BrowserRouter>
      <div className={darkMode ? "container dark" : "container light"}>
        <ThemePicker />
        <AdminSidebar />
        <h1>PARIKSHA</h1>
        <h3>"Let's Crack It"</h3>

        <Navbar darkMode={darkMode} setDarkMode={setDarkMode} />

        <div className="section">
          <Routes>
            <Route path="/" element={<Login />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            {userRoutes.map(([path, Page]) => (
              <Route
                key={path}
                path={path}
                element={
                  <ProtectedRoute>
                    <Page />
                  </ProtectedRoute>
                }
              />
            ))}

            {adminRoutes.map(([path, Page]) => (
              <Route
                key={path}
                path={path}
                element={
                  <ProtectedRoute allowedRole="admin">
                    <Page />
                  </ProtectedRoute>
                }
              />
            ))}
          </Routes>
        </div>
      </div>
    </BrowserRouter>
  );
}

export default App;