import { useEffect, useState } from "react";
import API from "../services/api";
import "./Students.css";

function Students() {
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("Loading students...");

  useEffect(() => {
    API.get("/dashboard/students")
      .then((res) => {
        setStudents(res.data.students);
        setStatus("");
      })
      .catch((err) => setStatus(err.response?.data?.message || "Could not load students."));
  }, []);

  const text = search.trim().toLowerCase();
  const shown = students.filter((s) => `${s.name} ${s.email} ${s.skills || ""}`.toLowerCase().includes(text));

  return (
    <div className="students-page">
      <h2>Students</h2>
      <p>{students.length} with an interview scheduled by you</p>

      <input
        type="search"
        aria-label="Search students"
        placeholder="Search by name, email or skill"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      {status || shown.length === 0 ? (
        <p className="students-empty">{status || "No students found."}</p>
      ) : (
        <div className="students-table">
          <table>
            <thead>
              <tr><th>Name</th><th>Email</th><th>Phone</th><th>Skills</th><th>Attempts on your tests</th></tr>
            </thead>
            <tbody>
              {shown.map((s) => (
                <tr key={s._id}>
                  <td>{s.name}</td>
                  <td><a href={`mailto:${s.email}`}>{s.email}</a></td>
                  <td>{s.phone || "—"}</td>
                  <td>{s.skills || "—"}</td>
                  <td>{s.tests}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default Students;