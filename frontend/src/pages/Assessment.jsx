import { useState, useEffect, useRef } from "react";
import { Link, useParams } from "react-router-dom";
import API from "../services/api";
import WebcamBox from "../components/WebcamBox";
import "./Assessment.css";

function Assessment() {
  const { id } = useParams();

  const [assessment, setAssessment] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loadError, setLoadError] = useState("");
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState({});
  const [timeLeft, setTimeLeft] = useState(null);
  const [started, setStarted] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [result, setResult] = useState(null);
  const [showCheck, setShowCheck] = useState(false);
  const [violation, setViolation] = useState("");
  const [exits, setExits] = useState(0);

  const submitting = useRef(false);
  const deadline = useRef(0);

  const running = started && !result;

  useEffect(() => {
    const load = async () => {
      try {
        const [list, qs] = await Promise.all([
          API.get("/assessments"),
          API.get(`/questions/${id}`),
        ]);

        const found = list.data.assessments.find(
          (a) => a._id === id
        );

        if (!found) {
          setLoadError("Assessment not found.");
          return;
        }

        setAssessment(found);
        setQuestions(qs.data.questions);
      } catch (error) {
        setLoadError(
          error.response?.data?.message ||
          "Could not load this test."
        );
      }
    };

    load();
  }, [id]);

  const submit = async () => {
    if (submitting.current) return;

    submitting.current = true;

    try {
      const res = await API.post("/submissions", {
        assessmentId: id,
        answers: Object.entries(answers).map(
          ([questionId, selectedAnswer]) => ({
            questionId,
            selectedAnswer,
          })
        ),
      });

      setResult(res.data);

      if (document.fullscreenElement) {
        await document.exitFullscreen().catch(() => {});
      }
    } catch (error) {
      submitting.current = false;

      alert(
        error.response?.data?.message ||
        "Submission failed. Please try again."
      );
    }
  };

  // Assessment timer
  useEffect(() => {
    if (!running) return;

    const timer = setTimeout(() => {
      const left = Math.max(
        0,
        Math.ceil((deadline.current - Date.now()) / 1000)
      );

      setTimeLeft(left);
    }, 1000);

    return () => clearTimeout(timer);
  }, [running, timeLeft]);

  useEffect(() => {
    if (running && timeLeft === 0) {
      submit();
    }
  }, [running, timeLeft]);

  // Tab switching and fullscreen monitoring
  useEffect(() => {
    if (!running) return;

    const onHide = () => {
      if (document.hidden) {
        setViolation("You switched to another tab or window.");
        setExits((n) => n + 1);
      }
    };

    const onFullscreen = () => {
      if (!document.fullscreenElement && !submitting.current) {
        setViolation("You left fullscreen mode.");
        setExits((n) => n + 1);
      }
    };

    document.addEventListener("visibilitychange", onHide);
    document.addEventListener("fullscreenchange", onFullscreen);

    return () => {
      document.removeEventListener("visibilitychange", onHide);
      document.removeEventListener("fullscreenchange", onFullscreen);
    };
  }, [running]);

  // Start only after camera and AI model are ready
  const start = async () => {
    if (!cameraReady || questions.length === 0 || !isOpen()) return;

    try {
      if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch (error) {
      console.warn("Fullscreen unavailable:", error);
    }

    // the test ends at the duration or the closing time, whichever is first
    deadline.current = Math.min(
      Date.now() + assessment.duration * 60000,
      new Date(assessment.expiresAt).getTime()
    );

    setTimeLeft(Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000)));
    setStarted(true);
  };

  const isOpen = () =>
    Date.now() >= new Date(assessment?.startsAt).getTime() &&
    Date.now() < new Date(assessment?.expiresAt).getTime();

  const when = (date) =>
    date
      ? new Date(date).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })
      : "Not set";

  const resume = async () => {
    await document.documentElement.requestFullscreen?.().catch(() => {});
    setViolation("");
  };

  if (loadError) {
    return (
      <div className="assessment-page">
        <h2>{loadError}</h2>
      </div>
    );
  }

  if (!assessment) {
    return (
      <div className="assessment-page">
        <p>Loading test...</p>
      </div>
    );
  }

  const q = questions[current];

  const setAnswer = (value) => {
    if (!q) return;

    setAnswers((prev) => ({
      ...prev,
      [q._id]: value,
    }));
  };

  return (
    <div className="assessment-page">

      {running && violation && (
        <div className="exam-block" role="alertdialog">
          <div>
            <h3>Test paused from view</h3>
            <p>{violation} The timer is still running.</p>
            <p>Screen warnings: {exits}</p>
            <button onClick={resume}>Return to test</button>
          </div>
        </div>
      )}

      <div className="assessment-page-header">
        <h2>{assessment.title}</h2>
      </div>

      {result ? (
        <div className="result-box">
          <h2>Assessment Completed</h2>

          <h3>
            MCQ Score: {result.score} /{" "}
            {questions
              .filter((x) => x.type === "mcq")
              .reduce((s, x) => s + x.marks, 0)}
          </h3>

          {questions.some((x) => x.type === "coding") && (
            <p>
              Coding answers are saved but not graded automatically.
            </p>
          )}

          <div className="result-actions">
            <Link to="/assessment">Back to Assessments</Link>
            <Link to="/dashboard" className="secondary">
              Go to Dashboard
            </Link>
          </div>
        </div>
      ) : (
        <>
          {started && (
            <>
              <h3 className="assessment-timer">
                Time left: {Math.floor(timeLeft / 60)}:
                {String(timeLeft % 60).padStart(2, "0")}
              </h3>

              {timeLeft <= 60 && (
                <p className="warning-text">
                  Less than 1 minute left!
                </p>
              )}
            </>
          )}

          {/* One layout class at a time, so the grids don't override each other */}
          <div
            className={
              started
                ? "assessment-layout"
                : "assessment-preparation-layout"
            }
          >

            {!started ? (
              <div className="assessment-start">
                <h3>Assessment Instructions</h3>

                <p>{assessment.description}</p>

                <p>Total Questions: {questions.length}</p>

                <p>
                  Duration: {assessment.duration} Minutes
                </p>

                <p>Opens: {when(assessment.startsAt)}</p>
                <p>Closes: {when(assessment.expiresAt)}</p>

                <div className="precheck-instructions">
                  <h4>Before starting:</h4>
                  <p>✓ Allow camera and microphone permission</p>
                  <p>✓ Keep your face visible</p>
                  <p>✓ Ensure a stable internet connection</p>
                </div>

                <button
                  onClick={() => setShowCheck(true)}
                  disabled={questions.length === 0 || !isOpen()}
                >
                  {isOpen() ? "Continue to camera check" : "Test is not open"}
                </button>
              </div>
            ) : (
              <div className="question-sidebar">
                <h3>Questions</h3>

                <div className="question-numbers">
                  {questions.map((item, i) => (
                    <button
                      key={item._id}
                      className={
                        current === i
                          ? "question-btn active-question"
                          : "question-btn"
                      }
                      onClick={() => setCurrent(i)}
                    >
                      Q{i + 1}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Camera opens only after the instructions */}
            {(showCheck || started) && (
              <div
                className={
                  started ? "proctoring-panel" : "assessment-precheck"
                }
              >
                <WebcamBox
                  onReady={setCameraReady}
                  started={started}
                  onContinue={start}
                  onClose={() => {
                    setShowCheck(false);
                    setCameraReady(false);
                  }}
                />
              </div>
            )}

            {started && q && (
              <div className="question-panel">
                <h2>Question {current + 1}</h2>

                <p>{q.questionText}</p>

                {q.type === "mcq" ? (
                  q.options.filter(Boolean).map((option, i) => (
                    <label key={i} className="option">
                      <input
                        type="radio"
                        name={q._id}
                        checked={answers[q._id] === option}
                        onChange={() => setAnswer(option)}
                      />
                      <span>{option}</span>
                    </label>
                  ))
                ) : (
                  <textarea
                    className="code-editor"
                    placeholder="Write your code here"
                    value={answers[q._id] || ""}
                    onChange={(e) => setAnswer(e.target.value)}
                  />
                )}

                <div className="navigation-buttons">
                  <button
                    disabled={current === 0}
                    onClick={() => setCurrent(current - 1)}
                  >
                    Previous
                  </button>

                  {current < questions.length - 1 ? (
                    <button
                      onClick={() => setCurrent(current + 1)}
                    >
                      Next
                    </button>
                  ) : (
                    <button onClick={submit}>
                      Submit Test
                    </button>
                  )}
                </div>
              </div>
            )}

          </div>
        </>
      )}
    </div>
  );
}

export default Assessment;