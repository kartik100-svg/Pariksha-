import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../services/api";
import "./ScheduleInterview.css";

// ---------- settings: change these if your routes differ ----------
// GET endpoint that returns the interviews scheduled by the logged-in interviewer
const LIST_ENDPOINT = "/interviews";
// Page the "Join as interviewer" button opens
const joinPath = (interview) =>
  `/interview-room/${interview._id || interview.id}?role=interviewer`;
// An interview stays joinable for this long after its start time
const JOIN_WINDOW_MS = 60 * 60 * 1000;

// ---------- small helpers (display only) ----------
const todayString = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);

const formatDate = (value) => {
  if (!value) return "";
  return new Date(`${String(value).slice(0, 10)}T00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const formatTime = (value) => {
  if (!value) return "";
  const [h, m] = value.split(":");
  const d = new Date();
  d.setHours(Number(h), Number(m), 0, 0);
  return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
};

// ---------- icons ----------
const Icon = ({ d, children }) => (
  <svg
    className="si-icon"
    viewBox="0 0 24 24"
    width="18"
    height="18"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {d ? <path d={d} /> : children}
  </svg>
);

const CalendarIcon = () => (
  <Icon>
    <rect x="3" y="5" width="18" height="16" rx="3" />
    <path d="M8 3v4M16 3v4M3 10h18" />
  </Icon>
);
const ClockIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </Icon>
);
const MailIcon = () => (
  <Icon>
    <rect x="3" y="5" width="18" height="14" rx="3" />
    <path d="m4 7 8 6 8-6" />
  </Icon>
);
const LinkIcon = () => (
  <Icon d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.7l1-1" />
);
const UserIcon = () => (
  <Icon>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c1-4 4-6 8-6s7 2 8 6" />
  </Icon>
);

const toList = (data) => {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.interviews)) return data.interviews;
  if (Array.isArray(data?.data)) return data.data;
  return [];
};

const getStatus = (i) => String(i.status || "scheduled").toLowerCase();

const getWhen = (i) => {
  if (!i.date) return null;
  const d = new Date(`${String(i.date).slice(0, 10)}T${i.time || "00:00"}`);
  return Number.isNaN(d.getTime()) ? null : d;
};

// Past means: not scheduled, no valid date, or the join window is over.
const isPast = (i) => {
  const when = getWhen(i);
  if (getStatus(i) !== "scheduled") return true;
  return !when || Date.now() > when.getTime() + JOIN_WINDOW_MS;
};

function InterviewCard({ interview, onJoin }) {
  const status = getStatus(interview);
  const overdue = status === "scheduled" && isPast(interview);
  const student =
    interview.studentEmail || interview.student?.email || interview.student || "";

  return (
    <article className="si-item">
      <div className="si-item-top">
        <h4 className="si-item-title">{interview.title || "Untitled interview"}</h4>
        <span className={`si-badge si-badge-${overdue ? "overdue" : status}`}>
          {overdue ? "overdue" : status}
        </span>
      </div>

      {interview.description ? (
        <p className="si-item-desc">{interview.description}</p>
      ) : null}

      <ul className="si-item-meta">
        <li>
          <CalendarIcon />
          <span>{formatDate(interview.date) || "No date"}</span>
        </li>
        <li>
          <ClockIcon />
          <span>{formatTime(interview.time) || "No time"}</span>
        </li>
        {student ? (
          <li className="si-item-student">
            <MailIcon />
            <span>{typeof student === "string" ? student : ""}</span>
          </li>
        ) : null}
      </ul>

      {status === "scheduled" && !overdue ? (
        <button
          type="button"
          className="si-join"
          onClick={() => {
            // Check again in case the page has been open for a while.
            if (isPast(interview)) {
              alert("This interview has ended.");
              return;
            }
            onJoin(interview);
          }}
        >
          Join as interviewer
        </button>
      ) : null}
    </article>
  );
}

function ScheduleInterview() {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [studentEmail, setStudentEmail] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");

  // UI-only state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [copied, setCopied] = useState(false);

  // scheduled interviews list (UI + read-only fetch)
  const navigate = useNavigate();
  const [interviews, setInterviews] = useState([]);
  const [listLoading, setListLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [filter, setFilter] = useState("all");

  const loadInterviews = useCallback(async () => {
    setListError("");

    try {
      const res = await API.get(LIST_ENDPOINT);
      const list = toList(res.data);

      list.sort((a, b) => {
        const ta = getWhen(a)?.getTime() ?? 0;
        const tb = getWhen(b)?.getTime() ?? 0;
        return tb - ta;
      });

      setInterviews(list);
    } catch (err) {
      console.log(err.response?.data || err.message);
      setListError("Could not load your interviews.");
    } finally {
      setListLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInterviews();
  }, [loadInterviews]);

  const handleSchedule = async (e) => {
    e.preventDefault();

    setError("");
    setLoading(true);

    try {
      const res = await API.post("/interviews", {
        title,
        description,
        studentEmail,
        date,
        time,
      });

      console.log(res.data);

      loadInterviews();

      setResult({
        title,
        studentEmail,
        date,
        time,
        link: res.data?.interview?.meetingLink || "",
      });

      setTitle("");
      setDescription("");
      setStudentEmail("");
      setDate("");
      setTime("");
    } catch (err) {
      console.log(err.response?.data || err.message);
      setError(
        err.response?.data?.message ||
          "Failed to schedule the interview. Please check the details and try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const copyLink = async () => {
    if (!result?.link) return;

    try {
      await navigator.clipboard.writeText(result.link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy automatically. Please select and copy the link.");
    }
  };

  const startNew = () => {
    setResult(null);
    setError("");
    setCopied(false);
  };

  const upcomingCount = interviews.filter((i) => !isPast(i)).length;
  const completedCount = interviews.filter(
    (i) => getStatus(i) === "completed"
  ).length;

  const visibleInterviews = interviews.filter((i) => {
    if (filter === "upcoming") return !isPast(i);
    if (filter === "past") return isPast(i);
    return true;
  });

  // summary shows what is being typed, or what was just scheduled
  const view = result || { title, studentEmail, date, time, link: "" };

  return (
    <div className="si-page">
      <header className="si-header">
        <h2 className="si-title">Schedule interview</h2>
        <p className="si-sub">
          Invite a student, pick a slot, and a meeting link is generated for
          you.
        </p>
      </header>

      <div className="si-stats">
        <div className="si-stat">
          <span className="si-stat-value">{listLoading ? "-" : interviews.length}</span>
          <span className="si-stat-label">Total scheduled</span>
        </div>
        <div className="si-stat">
          <span className="si-stat-value">{listLoading ? "-" : upcomingCount}</span>
          <span className="si-stat-label">Upcoming</span>
        </div>
        <div className="si-stat">
          <span className="si-stat-value">{listLoading ? "-" : completedCount}</span>
          <span className="si-stat-label">Completed</span>
        </div>
      </div>

      <div className="si-layout">
        {/* ---------- Left: form / success ---------- */}
        <section className="si-card">
          {result ? (
            <div className="si-success" role="status">
              <div className="si-success-badge">
                <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                </svg>
              </div>

              <h3 className="si-success-title">Interview scheduled</h3>
              <p className="si-success-text">
                {result.studentEmail} will be able to join with the link below.
              </p>

              {result.link ? (
                <div className="si-linkbox">
                  <span className="si-linktext">{result.link}</span>
                  <button type="button" className="si-btn" onClick={copyLink}>
                    {copied ? "Copied" : "Copy link"}
                  </button>
                </div>
              ) : null}

              {error ? (
                <p className="si-error" role="alert">
                  {error}
                </p>
              ) : null}

              <button type="button" className="si-submit" onClick={startNew}>
                Schedule another
              </button>
            </div>
          ) : (
            <form className="si-form" onSubmit={handleSchedule}>
              {error ? (
                <p className="si-error" role="alert">
                  {error}
                </p>
              ) : null}

              <div className="si-field">
                <label className="si-label" htmlFor="si-title">
                  Interview title
                </label>
                <input
                  id="si-title"
                  className="si-input"
                  type="text"
                  placeholder="e.g. Backend developer round 1"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                />
              </div>

              <div className="si-field">
                <label className="si-label" htmlFor="si-email">
                  Student email
                </label>
                <input
                  id="si-email"
                  className="si-input"
                  type="email"
                  placeholder="student@example.com"
                  value={studentEmail}
                  onChange={(e) => setStudentEmail(e.target.value)}
                  required
                />
              </div>

              <div className="si-field">
                <label className="si-label" htmlFor="si-desc">
                  Description <span className="si-optional">optional</span>
                </label>
                <textarea
                  id="si-desc"
                  className="si-input si-textarea"
                  placeholder="Topics, instructions or what the student should prepare"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                />
              </div>

              <div className="si-row">
                <div className="si-field">
                  <label className="si-label" htmlFor="si-date">
                    Date
                  </label>
                  <input
                    id="si-date"
                    className="si-input"
                    type="date"
                    min={todayString()}
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    required
                  />
                </div>

                <div className="si-field">
                  <label className="si-label" htmlFor="si-time">
                    Time
                  </label>
                  <input
                    id="si-time"
                    className="si-input"
                    type="time"
                    value={time}
                    onChange={(e) => setTime(e.target.value)}
                    required
                  />
                </div>
              </div>

              <button type="submit" className="si-submit" disabled={loading}>
                {loading ? (
                  <>
                    <span className="si-spinner" aria-hidden="true" />
                    Scheduling...
                  </>
                ) : (
                  "Schedule interview"
                )}
              </button>
            </form>
          )}
        </section>

        {/* ---------- Right: live summary ---------- */}
        <aside className="si-card si-summary">
          <h3 className="si-summary-title">Summary</h3>

          <ul className="si-summary-list">
            <li className="si-summary-item">
              <UserIcon />
              <div>
                <span className="si-summary-label">Interview</span>
                <span className={`si-summary-value ${view.title ? "" : "empty"}`}>
                  {view.title || "Not set yet"}
                </span>
              </div>
            </li>

            <li className="si-summary-item">
              <MailIcon />
              <div>
                <span className="si-summary-label">Student</span>
                <span className={`si-summary-value ${view.studentEmail ? "" : "empty"}`}>
                  {view.studentEmail || "Not set yet"}
                </span>
              </div>
            </li>

            <li className="si-summary-item">
              <CalendarIcon />
              <div>
                <span className="si-summary-label">Date</span>
                <span className={`si-summary-value ${view.date ? "" : "empty"}`}>
                  {formatDate(view.date) || "Not set yet"}
                </span>
              </div>
            </li>

            <li className="si-summary-item">
              <ClockIcon />
              <div>
                <span className="si-summary-label">Time</span>
                <span className={`si-summary-value ${view.time ? "" : "empty"}`}>
                  {formatTime(view.time) || "Not set yet"}
                </span>
              </div>
            </li>

            <li className="si-summary-item">
              <LinkIcon />
              <div>
                <span className="si-summary-label">Meeting link</span>
                <span className={`si-summary-value ${view.link ? "" : "empty"}`}>
                  {view.link ? "Ready to share" : "Created after you schedule"}
                </span>
              </div>
            </li>
          </ul>
        </aside>
      </div>

      {/* ---------- Your scheduled interviews ---------- */}
      <section className="si-list-section">
        <div className="si-list-head">
          <h3 className="si-list-title">
            Your interviews
            {!listLoading && !listError ? (
              <span className="si-count">{interviews.length}</span>
            ) : null}
          </h3>

          <div className="si-tabs" role="tablist">
            {[
              ["all", "All"],
              ["upcoming", "Upcoming"],
              ["past", "Past"],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={filter === key}
                className={`si-tab ${filter === key ? "active" : ""}`}
                onClick={() => setFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {listLoading ? (
          <p className="si-empty">Loading your interviews...</p>
        ) : listError ? (
          <div className="si-empty">
            <p className="si-error">{listError}</p>
            <button type="button" className="si-btn" onClick={loadInterviews}>
              Try again
            </button>
          </div>
        ) : visibleInterviews.length === 0 ? (
          <p className="si-empty">
            {interviews.length === 0
              ? "You haven't scheduled any interviews yet. Use the form above to create your first one."
              : "No interviews in this view."}
          </p>
        ) : (
          <div className="si-grid">
            {visibleInterviews.map((interview) => (
              <InterviewCard
                key={interview._id || interview.id}
                interview={interview}
                onJoin={(i) => navigate(joinPath(i))}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default ScheduleInterview;