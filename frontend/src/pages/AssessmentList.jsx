
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../services/api";
import "./AssessmentList.css";

function AssessmentList() {
  const [assessments, setAssessments] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    const fetchAssessments = async () => {
      const res = await API.get("/assessments");
      setAssessments(res.data.assessments);
    };

    fetchAssessments();
  }, []);

  return (
    <div className="assessment-list-page">
      <div className="assessment-list-header">
        <span className="assessment-eyebrow">LEARNING PORTAL</span>
        <h2>Available Assessments</h2>
        <p>Choose an assessment and test your technical knowledge.</p>
      </div>

      <div className="assessment-list-grid">
        {assessments.map((assessment) => (
          <div className="assessment-list-card" key={assessment._id}>
            <div className="assessment-card-icon">
              <span>✦</span>
            </div>

            <h3>{assessment.title}</h3>
            <p className="assessment-card-description">
              {assessment.description}
            </p>

            <div className="assessment-card-meta">
              <span>Type: {assessment.type}</span>
              <span>Duration: {assessment.duration} minutes</span>
            </div>

            <button
              className="assessment-start-btn"
              onClick={() => navigate(`/assessment/${assessment._id}`)}
            >
              Start Test <span>→</span>
            </button>
          </div>
        ))}
      </div>

      {assessments.length === 0 && (
        <div className="assessment-empty">
          <h3>No assessments available</h3>
          <p>Please check again later.</p>
        </div>
      )}
    </div>
  );
}

export default AssessmentList;
