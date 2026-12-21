
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../services/api";
import "./Interview.css";

function Interview() {
  const [interviews, setInterviews] = useState([]);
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

  const handleJoinInterview = (interview) => {
    const interviewTime = new Date(
      `${interview.date}T${interview.time}`
    );

    const now = new Date();

    const startWindow = new Date(
      interviewTime.getTime() - 10 * 60 * 1000
    );

    const endWindow = new Date(
      interviewTime.getTime() + 10 * 60 * 1000
    );

    if (now < startWindow) {
      alert("Interview has not started yet.");
      return;
    }

    if (now > endWindow) {
      alert("Sorry, you are late for joining interview.");
      return;
    }

    navigate(`/interview-room/${interview._id}`);
  };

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
              {interviews.length}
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
              <h2>Upcoming Interviews</h2>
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
              {interviews.map((interview) => (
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
                      {interview.status || "Scheduled"}
                    </div>
                  </div>

                  <div className="student-interview-details">
                    <div className="interview-detail-item">
                      <span className="interview-detail-icon">▦</span>
                      <div>
                        <small>INTERVIEW DATE</small>
                        <strong>{interview.date}</strong>
                      </div>
                    </div>

                    <div className="interview-detail-item">
                      <span className="interview-detail-icon">◷</span>
                      <div>
                        <small>START TIME</small>
                        <strong>{interview.time}</strong>
                      </div>
                    </div>

                    <button
                      className="student-join-btn"
                      onClick={() => handleJoinInterview(interview)}
                    >
                      Join Interview
                      <span>→</span>
                    </button>
                  </div>

                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

export default Interview;
