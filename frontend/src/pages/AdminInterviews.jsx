import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../services/api";

// An interview stays joinable for this long after its start time.
const JOIN_WINDOW_MS = 60 * 60 * 1000;

const getStatus = (interview, now) => {
  const status = String(interview.status || "scheduled").toLowerCase();
  if (status !== "scheduled") return status;

  const start = new Date(
    `${String(interview.date).slice(0, 10)}T${interview.time}`
  ).getTime();

  // A missing or invalid date cannot be joined.
  if (Number.isNaN(start)) return "not set";

  return now > start + JOIN_WINDOW_MS ? "overdue" : "scheduled";
};

function AdminInterviews() {
  const [interviews, setInterviews] = useState([]);
  const [now, setNow] = useState(Date.now());
  const navigate = useNavigate();

  useEffect(() => {
    const fetchInterviews = async () => {
      try {
        const res = await API.get("/interviews/admin");
        // Newest date and time first; interviews without one go last.
        const getTime = (i) =>
          new Date(`${String(i.date).slice(0, 10)}T${i.time}`).getTime() || 0;

        setInterviews(
          [...(res.data.interviews || [])].sort(
            (a, b) => getTime(b) - getTime(a)
          )
        );
      } catch (error) {
        console.log(error.response?.data || error.message);
      }
    };

    fetchInterviews();
  }, []);

  // Update the status without needing a page refresh.
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="interview-list-page">
      <h2>Scheduled Interviews</h2>

      {interviews.length === 0 ? (
        <div className="no-interview-card">
          <h3>No Interviews Scheduled</h3>
        </div>
      ) : (
        interviews.map((interview) => {
          const status = getStatus(interview, now);
          const canJoin = status === "scheduled";

          return (
            <div key={interview._id} className="interview-card">
              <h3>{interview.title}</h3>
              <p>{interview.description}</p>
              <p><strong>Date:</strong> {interview.date || "Not set"}</p>
              <p><strong>Time:</strong> {interview.time || "Not set"}</p>
              <p>
                <strong>Status:</strong>{" "}
                <span
                  style={
                    status === "overdue" ? { color: "#fdba74" } : undefined
                  }
                >
                  {status}
                </span>
              </p>

              <button
                className="join-btn"
                disabled={!canJoin}
                style={
                  canJoin
                    ? undefined
                    : { opacity: 0.5, cursor: "not-allowed" }
                }
                onClick={() =>
                  navigate(
                    `/interview-room/${interview._id}?role=interviewer`
                  )
                }
              >
                {canJoin ? "Join as Interviewer" : "Join unavailable"}
              </button>
            </div>
          );
        })
      )}
    </div>
  );
}

export default AdminInterviews;