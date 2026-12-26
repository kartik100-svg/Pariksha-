import { Link, useNavigate } from "react-router-dom";
import { FaClipboardList, FaVideo, FaUsers, FaChartBar } from "react-icons/fa";

const steps = [
  ["/create-assessment", "Create an assessment", "Set the title, type, duration and marks"],
  ["/add-question", "Add questions", "Attach questions using the assessment ID"],
  ["/schedule-interview", "Schedule interviews", "Pick a date and time"],
  ["/results", "Review results", "Check how students performed"],
];

function AdminDashboard() {
  const navigate = useNavigate();

  return (
    <div className="admin-dashboard">
      <h2>Admin Dashboard</h2>

      <div className="admin-grid">
        <div className="admin-card">
          <FaClipboardList className="admin-icon" />
          <h3>Create Assessment</h3>
          <p>Add MCQ and coding questions</p>
          <button onClick={() => navigate("/create-assessment")}>Manage Tests</button>
        </div>

        <div className="admin-card">
          <FaVideo className="admin-icon" />
          <h3>Conduct Interviews</h3>
          <p>Schedule and manage interviews</p>
          <button onClick={() => navigate("/schedule-interview")}>Schedule Interview</button>
          <button onClick={() => navigate("/admin-interviews")} style={{ marginTop: "12px" }}>
            View Interviews
          </button>
        </div>

        <div className="admin-card">
          <FaUsers className="admin-icon" />
          <h3>Student Management</h3>
          <p>View all registered students</p>
          <button onClick={() => navigate("/students")}>View Students</button>
        </div>

        <div className="admin-card">
          <FaChartBar className="admin-icon" />
          <h3>Publish Results</h3>
          <p>Upload grades and feedback</p>
          <button onClick={() => navigate("/results")}>Publish</button>
        </div>
      </div>

      <section className="admin-flow">
        <h3>How to run an exam</h3>
        <ol>
          {steps.map(([to, title, text], i) => (
            <li key={to}>
              <Link to={to}>
                <b>{i + 1}</b>
                <span>
                  <strong>{title}</strong>
                  <small>{text}</small>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}

export default AdminDashboard;