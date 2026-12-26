import { useEffect, useState } from "react";
import API from "../services/api";
import "./Results.css";

function Results() {
  const [results, setResults] = useState([]);
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    API.get("/submissions/my-results")
      .then((res) => {
        const newestFirst = [...res.data.results].sort(
          (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
        );
        setResults(newestFirst);
        setStatus("done");
      })
      .catch(() => setStatus("error"));
  }, []);

  return (
    <div className="results">
      <h2>My Results</h2>

      {status === "loading" && <p className="results-note">Loading results...</p>}
      {status === "error" && <p className="results-note">Could not load results. Refresh to try again.</p>}
      {status === "done" && results.length === 0 && (
        <p className="results-note">No results yet. Take an assessment to see your score here.</p>
      )}

      <ul className="results-list">
        {results.map((item) => {
          const test = item.assessmentId;
          const total = item.maxScore || 0;
          const percent = total ? Math.min(100, Math.round((item.score / total) * 100)) : 0;

          return (
            <li key={item._id} className="result-card">
              <div>
                <h3>{test?.title || "Deleted assessment"}</h3>
                <p>
                  {test?.type === "coding" ? "Coding" : "MCQ"}, taken{" "}
                  {new Date(item.createdAt).toLocaleString("en-IN", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </p>
              </div>

              <div className="result-score">
                <strong>{item.score} / {total}</strong>
                <div className="result-bar">
                  <span style={{ width: `${percent}%` }} />
                </div>
                <small>{percent}%</small>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export default Results;