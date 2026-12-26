import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FaArrowRight, FaClipboardList, FaVideo, FaChartBar, FaUserEdit } from "react-icons/fa";
import "./StudentExtras.css";

const actions = [
  ["/assessment", "Take an assessment", "Practice MCQ and coding tests", FaClipboardList],
  ["/interview", "Your interviews", "See sessions and join them", FaVideo],
  ["/results", "Check results", "Review your scores", FaChartBar],
  ["/profile", "Update profile", "Add your skills and bio", FaUserEdit],
];

function StudentExtras({ interview }) {
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);

  const left = interview ? Math.max(0, interview.scheduledAt - now) : 0;
  const time = [
    [Math.floor(left / 86400000), "days"],
    [Math.floor(left / 3600000) % 24, "hours"],
    [Math.floor(left / 60000) % 60, "minutes"],
  ];

  return (
    <section className="student-extras">
      <div className="next-interview">
        <div>
          <p>{interview ? "Your next interview" : "No interview scheduled"}</p>
          <h3>{interview ? interview.title : "Use the time to practice"}</h3>
          <Link to={interview ? "/interview" : "/assessment"}>
            {interview ? "View interview" : "Start practicing"} <FaArrowRight />
          </Link>
        </div>
        {interview && (
          <div className="countdown">
            {time.map(([value, label]) => (
              <span key={label}><strong>{value}</strong>{label}</span>
            ))}
          </div>
        )}
      </div>

      <div className="quick-actions">
        {actions.map(([to, title, text, Icon]) => (
          <Link key={to} to={to}>
            <Icon />
            <strong>{title}</strong>
            <span>{text}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}

export default StudentExtras;