import { useEffect, useState } from "react";
import API from "../services/api";
import "./Students.css";

function TeacherResults() {
  const [results, setResults] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("Loading results...");

  useEffect(() => {
    API.get("/dashboard/results")
      .then((res) => {
        setResults(res.data.results);
        setStatus("");
      })
      .catch((err) => setStatus(err.response?.data?.message || "Could not load results."));
  }, []);

  const text = search.trim().toLowerCase();
  const shown = results.filter((r) => `${r.student} ${r.email} ${r.test}`.toLowerCase().includes(text));

  return (
    <div className="students-page">
      <h2>Student Results</h2>
      <p>{results.length} attempts on your tests</p>

      <input
        type="search"
        aria-label="Search results"
        placeholder="Search by student or test"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {status || shown.length === 0 ? (
        <p className="students-empty">{status || "No results found."}</p>
      ) : (
        <div className="students-table">
          <table>
            <thead>
              <tr><th>Student</th><th>Email</th><th>Test</th><th>Score</th><th>Submitted</th></tr>
            </thead>
            <tbody>
              {shown.map((r) => (
                <tr key={r.id}>
                  <td>{r.student}</td>
                  <td>{r.email}</td>
                  <td>{r.test}</td>
                  <td>{r.score} / {r.total}</td>
                  <td>{new Date(r.date).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default TeacherResults;