import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../services/api";
import "./Interview.css";

// Students can join from 10 minutes before until 10 minutes after the start.
const JOIN_WINDOW_MS = 10 * 60 * 1000;

const BUTTON_TEXT = {
  open: "Join Interview",
  upcoming: "Not started yet",
  ended: "Interview ended",
  unavailable: "Date not set",
};

const getJoinState = (interview, now) => {
  const status = String(interview.status || "scheduled").toLowerCase();
  if (status !== "scheduled") return "ended";

  if (!interview.date || !interview.time) return "unavailable";

  const start = new Date(
    `${String(interview.date).slice(0, 10)}T${interview.time}`
  ).getTime();

  if (Number.isNaN(start)) return "unavailable";
  if (now < start - JOIN_WINDOW_MS) return "upcoming";
  if (now > start + JOIN_WINDOW_MS) return "ended";
  return "open";
};

function Interview() {
  const [interviews, setInterviews] = useState([]);
  const [now, setNow] = useState(Date.now());
  const navigate = useNavigate();

  useEffect(() => {
    const fetchInterviews = async () => {
      try {
        const res = await API.get("/interviews/my");
        setInterviews(res.data.interviews || []);
      } catch (error) {
        console.log(error.response?.data || error.message);
      }
    };

    fetchInterviews();
  }, []);

  // Update the buttons without needing a page refresh.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const handleJoinInterview = (interview) => {
    const state = getJoinState(interview, Date.now());

    if (state !== "open") {
      alert(BUTTON_TEXT[state]);
      return;
    }

    navigate(`/interview-room/${interview._id}`);
  };

  // Count only interviews that are open now or still to come.
  const activeCount = interviews.filter((interview) =>
    ["open", "upcoming"].includes(getJoinState(interview, now))
  ).length;

  return (
    <div className="student-interview-page">
      <div className="student-interview-container">

        {/* Page Header */}
        <div className="student-interview-header">
          <div>
            <span className="student-interview-eyebrow">
              YOUR SCHEDULE
            </span>

            <h1>My Interviews</h1>

            <p>
              View your scheduled interviews and join your sessions.
            </p>
          </div>

          <div className="student-interview-count">
            <span className="interview-count-number">
              {activeCount}
            </span>
            <span className="interview-count-label">
              Scheduled
            </span>
          </div>
        </div>

        {/* Interview List */}
        <div className="student-interview-section">

          <div className="student-interview-section-heading">
            <div>
              <h2>Your Interviews</h2>
              <p>Stay prepared for your next opportunity.</p>
            </div>
          </div>

          {interviews.length === 0 ? (
            <div className="student-interview-empty">
              <div className="empty-interview-icon">
                <span>📅</span>
              </div>

              <h3>No Interviews Scheduled</h3>

              <p>
                You don't have any interviews scheduled right now.
                When an interviewer schedules a session, it will appear here.
              </p>
            </div>
          ) : (
            <div className="student-interview-list">
              {interviews.map((interview) => {
                const state = getJoinState(interview, now);

                return (
                  <div
                    key={interview._id}
                    className="student-interview-card"
                  >
                    <div className="student-interview-main">

                      <div className="student-interview-title-row">
                        <div className="student-interview-icon">
                          <span>✦</span>
                        </div>

                        <div className="student-interview-title">
                          <h3>{interview.title}</h3>

                          <span className="student-interview-type">
                            Technical Interview
                          </span>
                        </div>
                      </div>

                      <p className="student-interview-description">
                        {interview.description || "No description provided."}
                      </p>

                      <div className="student-interview-status">
                        <span className="status-dot"></span>
                        {state === "ended"
                          ? "Ended"
                          : interview.status || "Scheduled"}
                      </div>
                    </div>

                    <div className="student-interview-details">
                      <div className="interview-detail-item">
                        <span className="interview-detail-icon">▦</span>
                        <div>
                          <small>INTERVIEW DATE</small>
                          <strong>{interview.date || "Not set"}</strong>
                        </div>
                      </div>

                      <div className="interview-detail-item">
                        <span className="interview-detail-icon">◷</span>
                        <div>
                          <small>START TIME</small>
                          <strong>{interview.time || "Not set"}</strong>
                        </div>
                      </div>

                      <button
                        className="student-join-btn"
                        disabled={state !== "open"}
                        style={
                          state !== "open"
                            ? { opacity: 0.5, cursor: "not-allowed" }
                            : undefined
                        }
                        onClick={() => handleJoinInterview(interview)}
                      >
                        {BUTTON_TEXT[state]}
                        {state === "open" && <span>→</span>}
                      </button>
                    </div>

                  </div>
                );
              })}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

export default Interview;