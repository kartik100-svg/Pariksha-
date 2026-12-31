
import { Navigate, NavLink, useLocation } from "react-router-dom";
import {
  FaThLarge,
  FaClipboardList,
  FaQuestionCircle,
  FaCalendarPlus,
  FaVideo,
  FaUsers,
  FaChartBar,
  FaAdjust,
  FaSignOutAlt,
  FaShieldAlt,
} from "react-icons/fa";

import "./AdminSidebar.css";

const groups = [
  ["Overview", [["/admin", "Dashboard", FaThLarge]]],

  ["Assessments", [
    ["/create-assessment", "Create Assessment", FaClipboardList],
    ["/add-question", "Add Question", FaQuestionCircle],
    ["/cheating-report", "Cheating Report", FaShieldAlt],
  ]],

  ["Interviews", [
    ["/schedule-interview", "Schedule Interview", FaCalendarPlus],
    ["/admin-interviews", "View Interviews", FaVideo],
  ]],

  ["Students", [
    ["/students", "View Students", FaUsers],
    ["/results", "Publish Results", FaChartBar],
  ]],
];

const studentGroups = [
  ["Overview", [["/dashboard", "Dashboard", FaThLarge]]],

  ["Learning", [
    ["/assessment", "Assessments", FaClipboardList],
    ["/interview", "Interviews", FaVideo],
    ["/results", "My Results", FaChartBar],
  ]],
];

function getUser() {
  try {
    return JSON.parse(localStorage.getItem("user"));
  } catch {
    return null;
  }
}

// Reuse the existing navbar logout functionality.
function logout() {
  [...document.querySelectorAll(".navbar button")]
    .find((button) => /log\s?out/i.test(button.textContent))
    ?.click();
}

function toggleMode() {
  document.querySelector(".navbar .theme-btn")?.click();
}

function AdminSidebar() {
  const { pathname } = useLocation();

  const hidden =
    ["/", "/login", "/register"].includes(pathname) ||
    pathname.startsWith("/interview-room");

  const user = getUser();

  if (hidden || !user?.role) return null;

  // Admins should not access the student dashboard.
  if (user.role === "admin" && pathname === "/dashboard") {
    return <Navigate to="/admin" replace />;
  }

  const links = user.role === "admin" ? groups : studentGroups;

  return (
    <aside className="admin-sidebar">
      <div className="side-account">
        <NavLink to="/profile" className="side-profile">
          <em>{user.name?.charAt(0).toUpperCase() || "A"}</em>
          {user.name || "Profile"}
        </NavLink>

        <div className="side-actions">
          <button
            type="button"
            className="icon-btn"
            onClick={toggleMode}
            aria-label="Switch light or dark mode"
          >
            <FaAdjust />
          </button>

          <button
            type="button"
            className="icon-btn"
            onClick={logout}
            aria-label="Log out"
            title="Log out"
          >
            <FaSignOutAlt />
          </button>
        </div>
      </div>

      {links.map(([title, items]) => (
        <nav key={title} aria-label={title}>
          <span>{title}</span>

          {items.map(([to, label, Icon]) => (
            <NavLink key={to} to={to}>
              <Icon /> {label}
            </NavLink>
          ))}
        </nav>
      ))}
    </aside>
  );
}

export default AdminSidebar;
