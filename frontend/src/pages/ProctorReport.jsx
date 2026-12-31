import { useEffect, useState } from "react";
import API from "../services/api";

function ProctorReport() {
  const [tests, setTests] = useState([]);
  const [report, setReport] = useState(null);
  const [open, setOpen] = useState("");
  const [error, setError] = useState("");

  const fail = (e) => setError(e.response?.data?.message || "Could not load");

  useEffect(() => {
    API.get("/assessments").then((r) => setTests(r.data.assessments)).catch(fail);
  }, []);

  const load = (id) => {
    setReport(null);
    setError("");
    if (id) API.get(`/proctor/${id}`).then((r) => setReport(r.data)).catch(fail);
  };

  return (
    <div style={{ maxWidth: 900, margin: "0 auto", textAlign: "left" }}>
      <h2>Cheating Report</h2>
      <select onChange={(e) => load(e.target.value)}>
        <option value="">Choose a test</option>
        {tests.map((t) => <option key={t._id} value={t._id}>{t.title}</option>)}
      </select>

      {error && <p>{error}</p>}
      {report && report.students.length === 0 && <p>No attempts yet.</p>}

      {report?.students.map((s) => (
        <div key={s.id} style={{ border: "1px solid #8884", borderRadius: 12, padding: 14, marginTop: 12 }}>
          <strong>{s.name}</strong> ({s.email})
          <p>
            Score: {s.score ?? "Not submitted"} | Warnings: {s.events.length} |{" "}
            {s.events.length === 0 ? "Clear" : s.events.length < 5 ? "Check" : "Check first"}
          </p>
          {s.events.length > 0 && (
            <button onClick={() => setOpen(open === s.id ? "" : s.id)}>
              {open === s.id ? "Hide timeline" : "Show timeline"}
            </button>
          )}
          {open === s.id &&
            s.events.map((e, i) => (
              <div key={i} style={{ marginTop: 10 }}>
                <p>{new Date(e.at).toLocaleTimeString("en-IN")}: {e.event}</p>
                {e.snapshot && <img src={e.snapshot} alt={e.event} width="240" />}
              </div>
            ))}
        </div>
      ))}
    </div>
  );
}

export default ProctorReport;