
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import "./Dashboard.css";
import API from "../services/api";
import StudentExtras from "../components/StudentExtras";

import {
  FaClipboardCheck,
  FaVideo,
  FaChartLine,
  FaBell,
  FaCode,
  FaLaptopCode,
  FaCalendarAlt,
  FaUserGraduate,
} from "react-icons/fa";

function Dashboard() {
  const navigate = useNavigate();
  const [data, setData] = useState(null);

  useEffect(() => {
    const fetchDashboard = async () => {
      try {
        const res = await API.get("/dashboard");
        setData(res.data);
      } catch (error) {
        console.log(error.response?.data || error.message);
        navigate("/");
      }
    };

    fetchDashboard();
  }, [navigate]);

  if (!data) {
    return (
      <div className="modern-dashboard-loading">
        <div className="dashboard-loader"></div>
        <p>Preparing your dashboard...</p>
      </div>
    );
  }

  // Keep only future interviews and sort them by scheduled date/time.
  const upcomingInterviews = (data.upcomingInterviews || [])
    .map((interview) => ({
      ...interview,
      scheduledAt: new Date(
        `${interview.date}T${interview.time}`
      ),
    }))
    .filter(
      (interview) =>
        !Number.isNaN(interview.scheduledAt.getTime()) &&
        interview.scheduledAt.getTime() > Date.now()
    )
    .sort(
      (a, b) => a.scheduledAt.getTime() - b.scheduledAt.getTime()
    );

  const stats = [
    {
      title: "Assessments",
      value: data.stats.assessments,
      icon: <FaClipboardCheck />,
      color: "purple",
    },
    {
      title: "Interviews",
      value: data.stats.interviews,
      icon: <FaVideo />,
      color: "blue",
    },
    {
      title: "Performance",
      value: data.stats.performance,
      icon: <FaChartLine />,
      color: "green",
    },
    {
      title: "Completed",
      value: data.stats.completed,
      icon: <FaUserGraduate />,
      color: "orange",
    },
  ];

  return (
    <div className="modern-dashboard">

      {/* HEADER */}
      <header className="modern-dashboard-header">
        <div className="dashboard-welcome">
          <span className="dashboard-eyebrow">
            STUDENT OVERVIEW
          </span>

          <h2>Welcome back, {data.user.name} 👋</h2>

          <p>
            Here's what's happening with your learning journey.
          </p>
        </div>

        <div className="dashboard-header-actions">
          <button
            type="button"
            className="dashboard-notification"
            aria-label="Notifications"
          >
            <FaBell />
          </button>

          <div
            className="dashboard-profile"
            onClick={() => navigate("/profile")}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                navigate("/profile");
              }
            }}
          >
            <div className="dashboard-profile-avatar">
              {data.user.name?.charAt(0).toUpperCase()}
            </div>

            <div className="dashboard-profile-details">
              <strong>{data.user.name}</strong>
              <span>Student Account</span>
            </div>
          </div>
        </div>
      </header>

      {/* STATISTICS */}
      <section className="modern-stats-grid">
        {stats.map((stat) => (
          <div className="modern-stat-card" key={stat.title}>
            <div className={`modern-stat-icon ${stat.color}`}>
              {stat.icon}
            </div>

            <div className="modern-stat-info">
              <p>{stat.title}</p>
              <h3>{stat.value ?? 0}</h3>
            </div>
          </div>
        ))}
      </section>
      <StudentExtras interview={upcomingInterviews[0]} />
      {/* MAIN CONTENT */}
      <section className="dashboard-content-grid">

        {/* RECENT ASSESSMENTS */}
        <div className="dashboard-widget assessments-widget">
          <div className="dashboard-widget-header">
            <div className="dashboard-widget-title">
              <div className="widget-heading-icon purple">
                <FaCode />
              </div>

              <div>
                <h3>Recent Assessments</h3>
                <p>Track your latest assessment activity</p>
              </div>
            </div>
          </div>

          <div className="assessment-list">
            {data.recentAssessments?.length > 0 ? (
              data.recentAssessments.map((test, index) => (
                <div className="assessment-item" key={index}>
                  <div className="assessment-item-icon">
                    <FaLaptopCode />
                  </div>

                  <div className="assessment-item-details">
                    <h4>{test.title}</h4>
                    <span>Assessment #{index + 1}</span>
                  </div>

                  <div className="assessment-item-result">
                    <strong>{test.score ?? "—"}</strong>

                    <span
                      className={`assessment-status ${
                        test.status === "Completed"
                          ? "completed"
                          : "pending"
                      }`}
                    >
                      {test.status}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="dashboard-empty-state">
                <FaClipboardCheck />
                <h4>No assessments yet</h4>
                <p>
                  Your assessment activity will appear here.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* UPCOMING INTERVIEWS */}
        <div className="dashboard-widget interviews-widget">
          <div className="dashboard-widget-header">
            <div className="dashboard-widget-title">
              <div className="widget-heading-icon blue">
                <FaCalendarAlt />
              </div>

              <div>
                <h3>Upcoming Interviews</h3>
                <p>Your future scheduled interview sessions</p>
              </div>
            </div>
          </div>

          <div className="upcoming-interview-list">
            {upcomingInterviews.length > 0 ? (
              upcomingInterviews.map((interview, index) => (
                <div
                  className="upcoming-interview-item"
                  key={interview._id || index}
                >
                  <div className="interview-date-icon">
                    <FaVideo />
                  </div>

                  <div className="upcoming-interview-details">
                    <h4>{interview.title}</h4>

                    <p>
                      <FaCalendarAlt />
                      <span>
                        {interview.scheduledAt.toLocaleDateString(
                          "en-IN",
                          {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          }
                        )}
                      </span>
                    </p>

                    <p>
                      <FaCalendarAlt />
                      <span>
                        {interview.scheduledAt.toLocaleTimeString(
                          "en-IN",
                          {
                            hour: "2-digit",
                            minute: "2-digit",
                            hour12: true,
                          }
                        )}
                      </span>
                    </p>

                    <span className="interview-upcoming-label">
                      Upcoming session
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <div className="dashboard-empty-state">
                <FaCalendarAlt />
                <h4>No upcoming interviews</h4>
                <p>
                  Your future scheduled interviews will appear here.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}

export default Dashboard;
