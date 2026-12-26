import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaCode, FaListUl, FaClock, FaCalendarAlt } from "react-icons/fa";
import API from "../services/api";
import "./AssessmentList.css";

const isClosed = (a) => Boolean(a.expiresAt) && new Date(a.expiresAt) <= new Date();

function AssessmentList() {
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const navigate = useNavigate();

  useEffect(() => {
    const fetchAssessments = async () => {
      try {
        const res = await API.get("/assessments");
        setAssessments(res.data.assessments);
      } catch (err) {
        setError(err.response?.data?.message || "Could not load assessments. Please reload.");
      } finally {
        setLoading(false);
      }
    };

    fetchAssessments();
  }, []);

  // open tests first
  const sorted = [...assessments].sort((a, b) => isClosed(a) - isClosed(b));

  return (
    <div className="assessment-list-page">
      <div className="assessment-list-header">
        <h2>Assessments</h2>
        <p>Choose a test and check your technical knowledge.</p>
      </div>

      <div className="assessment-list-grid">
        {sorted.map((assessment) => {
          const closed = isClosed(assessment);
          const Icon = assessment.type === "coding" ? FaCode : FaListUl;

          return (
            <div className={`assessment-list-card ${closed ? "closed" : ""}`} key={assessment._id}>
              <div className="assessment-card-top">
                <div className="assessment-card-icon"><Icon /></div>
                <span className="assessment-badge">{closed ? "Closed" : "Open"}</span>
              </div>

              <h3>{assessment.title}</h3>
              <p className="assessment-card-description">{assessment.description}</p>

              <div className="assessment-card-meta">
                <span>{assessment.type === "coding" ? "Coding" : "MCQ"}</span>
                <span><FaClock /> {assessment.duration} min</span>
                {assessment.expiresAt && (
                  <span>
                    <FaCalendarAlt /> {closed ? "Ended" : "Ends"}{" "}
                    {new Date(assessment.expiresAt).toLocaleString("en-IN", {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </span>
                )}
              </div>

              <button
                className="assessment-start-btn"
                disabled={closed}
                onClick={() => navigate(`/assessment/${assessment._id}`)}
              >
                {closed ? "Test closed" : "Start test"}
              </button>
            </div>
          );
        })}
      </div>

      {(loading || error || assessments.length === 0) && (
        <div className="assessment-empty">
          <h3>{loading ? "Loading assessments..." : error || "No assessments available"}</h3>
        </div>
      )}
    </div>
  );
}

export default AssessmentList;