/* eslint-disable react-hooks/exhaustive-deps */

import { useState, useEffect, useRef, useCallback } from "react";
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
  const [showCheck, setShowCheck] = useState(false);

  const [result, setResult] = useState(null);
  const [violation, setViolation] = useState("");
  const [exits, setExits] = useState(0);

  const [currentTime, setCurrentTime] = useState(Date.now());
  const [resumeAvailable, setResumeAvailable] = useState(false);
  const [attemptLoading, setAttemptLoading] = useState(true);

  const submitting = useRef(false);
  const deadline = useRef(0);
  const saveTimer = useRef(null);
  const answersRef = useRef({});
  const currentRef = useRef(0);

  const running = started && !result;
  const backupKey = `pariksha-attempt-${id}`;

  // Keep latest values available to asynchronous functions.
  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    currentRef.current = current;
  }, [current]);

  // Refresh current time for assessment availability.
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  // Load assessment, questions and existing attempt.
  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setAttemptLoading(true);

      try {
        const [list, qs] = await Promise.all([
          API.get("/assessments"),
          API.get(`/questions/${id}`),
        ]);

        if (cancelled) return;

        const found = (list.data.assessments || []).find(
          (item) => item._id === id
        );

        if (!found) {
          setLoadError("Assessment not found.");
          return;
        }

        const loadedQuestions = qs.data.questions || [];

        setAssessment(found);
        setQuestions(loadedQuestions);

        const attemptResponse = await API.get(
          `/submissions/${id}/attempt`
        );

        if (cancelled) return;

        const { status, attempt } = attemptResponse.data;

        if (status === "completed" && attempt) {
          setResult({
            score: attempt.score,
            submission: attempt,
          });

          localStorage.removeItem(backupKey);
          return;
        }

        if (status === "in_progress" && attempt) {
          const serverAnswers = {};

          (attempt.answers || []).forEach((answer) => {
            serverAnswers[String(answer.questionId)] =
              answer.selectedAnswer;
          });

          let restoredAnswers = serverAnswers;
          let restoredQuestion =
            Number(attempt.currentQuestionIndex) || 0;

          // Restore local backup if it contains newer unsynced data.
          try {
            const rawBackup = localStorage.getItem(backupKey);

            if (rawBackup) {
              const backup = JSON.parse(rawBackup);

              if (backup.assessmentId === id) {
                restoredAnswers = {
                  ...serverAnswers,
                  ...(backup.answers || {}),
                };

                if (
                  Number.isInteger(backup.currentQuestionIndex) &&
                  backup.currentQuestionIndex >= 0
                ) {
                  restoredQuestion = backup.currentQuestionIndex;
                }
              }
            }
          } catch (error) {
            console.warn("Could not restore local backup:", error);
          }

          // Remove answers belonging to deleted questions.
          const validIds = new Set(
            loadedQuestions.map((question) => String(question._id))
          );

          Object.keys(restoredAnswers).forEach((questionId) => {
            if (!validIds.has(questionId)) {
              delete restoredAnswers[questionId];
            }
          });

          restoredQuestion = Math.min(
            Math.max(0, restoredQuestion),
            Math.max(0, loadedQuestions.length - 1)
          );

          setAnswers(restoredAnswers);
          setCurrent(restoredQuestion);

          answersRef.current = restoredAnswers;
          currentRef.current = restoredQuestion;

          setResumeAvailable(true);
          setShowCheck(true);
        }
      } catch (error) {
        if (!cancelled) {
          setLoadError(
            error.response?.data?.message ||
              "Could not load this test or your previous attempt."
          );
        }
      } finally {
        if (!cancelled) {
          setAttemptLoading(false);
        }
      }
    };

    load();

    return () => {
      cancelled = true;
    };
  }, [id]);

  // Assessment date validation.
  const startTime = assessment?.startsAt
    ? new Date(assessment.startsAt).getTime()
    : NaN;

  const endTime = assessment?.expiresAt
    ? new Date(assessment.expiresAt).getTime()
    : NaN;

  const validDates =
    Number.isFinite(startTime) &&
    Number.isFinite(endTime) &&
    endTime > startTime;

  const hasInvalidDates = !validDates;

  const isUpcoming = validDates && currentTime < startTime;
  const isExpired = validDates && currentTime >= endTime;

  const isOpen =
    validDates &&
    currentTime >= startTime &&
    currentTime < endTime;

  const hasQuestions = questions.length > 0;

  const when = (date) => {
    if (!date) return "Not set";

    const parsed = new Date(date);

    if (Number.isNaN(parsed.getTime())) {
      return "Invalid date";
    }

    return parsed.toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  };

  // Save progress to backend.
  const saveProgress = useCallback(
    async (
      answerData = answersRef.current,
      questionIndex = currentRef.current
    ) => {
      if (!started || submitting.current) return;

      try {
        await API.patch(`/submissions/${id}/progress`, {
          answers: Object.entries(answerData).map(
            ([questionId, selectedAnswer]) => ({
              questionId,
              selectedAnswer,
            })
          ),
          currentQuestionIndex: questionIndex,
        });

        localStorage.removeItem(backupKey);
      } catch (error) {
        console.warn("Progress could not be synced:", error);
      }
    },
    [started, id, backupKey]
  );

  // Save local backup immediately and sync to backend after a short delay.
  useEffect(() => {
    if (!started || result) return;

    const backup = {
      assessmentId: id,
      answers,
      currentQuestionIndex: current,
      savedAt: Date.now(),
    };

    try {
      localStorage.setItem(backupKey, JSON.stringify(backup));
    } catch (error) {
      console.warn("Could not save local backup:", error);
    }

    clearTimeout(saveTimer.current);

    saveTimer.current = setTimeout(() => {
      saveProgress(answers, current);
    }, 600);

    return () => clearTimeout(saveTimer.current);
  }, [started, answers, current, result, id, backupKey, saveProgress]);

  // Sync pending changes when internet returns.
  useEffect(() => {
    const onOnline = () => {
      if (started && !submitting.current) {
        saveProgress(answersRef.current, currentRef.current);
      }
    };

    window.addEventListener("online", onOnline);

    return () => {
      window.removeEventListener("online", onOnline);
    };
  }, [started, saveProgress]);

  // Submit the current attempt.
  const submit = useCallback(async () => {
    if (submitting.current || !started) return;

    submitting.current = true;
    clearTimeout(saveTimer.current);

    try {
      const res = await API.post("/submissions", {
        assessmentId: id,
        answers: Object.entries(answersRef.current).map(
          ([questionId, selectedAnswer]) => ({
            questionId,
            selectedAnswer,
          })
        ),
      });

      setResult(res.data);
      setStarted(false);
      setShowCheck(false);
      setResumeAvailable(false);

      localStorage.removeItem(backupKey);

      if (document.fullscreenElement) {
        await document.exitFullscreen().catch(() => {});
      }
    } catch (error) {
      submitting.current = false;

      // Keep a backup if submission fails.
      try {
        localStorage.setItem(
          backupKey,
          JSON.stringify({
            assessmentId: id,
            answers: answersRef.current,
            currentQuestionIndex: currentRef.current,
            savedAt: Date.now(),
          })
        );
      } catch (backupError) {
        console.warn("Could not preserve local backup:", backupError);
      }

      if (error.response?.status === 409) {
        // The server may have already completed this attempt.
        try {
          const response = await API.get(
            `/submissions/${id}/attempt`
          );

          if (response.data.status === "completed") {
            setResult({
              score: response.data.attempt.score,
              submission: response.data.attempt,
            });

            setStarted(false);
            localStorage.removeItem(backupKey);
            return;
          }
        } catch (refreshError) {
          console.warn("Could not refresh attempt:", refreshError);
        }
      }

      alert(
        error.response?.data?.message ||
          "Submission failed. Your answers are saved locally. Please try again when connected."
      );
    }
  }, [started, id, backupKey]);

  // Timer always uses the original server deadline.
  useEffect(() => {
    if (!running) return;

    const updateTimer = () => {
      const remaining = Math.max(
        0,
        Math.ceil((deadline.current - Date.now()) / 1000)
      );

      setTimeLeft(remaining);
    };

    updateTimer();

    const timer = setInterval(updateTimer, 500);

    return () => clearInterval(timer);
  }, [running]);

  useEffect(() => {
    if (running && timeLeft === 0) {
      submit();
    }
  }, [running, timeLeft, submit]);

  // Monitor tab switching and fullscreen changes.
  useEffect(() => {
    if (!running) return;

    const onHide = () => {
      if (document.hidden) {
        setViolation("You switched to another tab or window.");
        setExits((count) => count + 1);
      }
    };

    const onFullscreen = () => {
      if (!document.fullscreenElement && !submitting.current) {
        setViolation("You left fullscreen mode.");
        setExits((count) => count + 1);
      }
    };

    document.addEventListener("visibilitychange", onHide);
    document.addEventListener("fullscreenchange", onFullscreen);

    return () => {
      document.removeEventListener("visibilitychange", onHide);
      document.removeEventListener("fullscreenchange", onFullscreen);
    };
  }, [running]);

  // Start a new attempt or resume the existing attempt.
  const start = async () => {
    if (!cameraReady) {
      alert("Please complete the camera check first.");
      return;
    }

    if (!hasQuestions) {
      alert("This assessment does not have any questions.");
      return;
    }

    // Only new attempts need to be inside the assessment window.
    // Existing attempts are checked by the backend deadline.
    if (!resumeAvailable && (!validDates || !isOpen)) {
      alert("This assessment is not currently available.");
      setShowCheck(false);
      setCameraReady(false);
      return;
    }

    try {
      const response = await API.post(
        `/submissions/start/${id}`
      );

      const attempt = response.data.attempt;

      if (response.data.status === "completed") {
        setResult({
          score: attempt?.score || 0,
          submission: attempt,
        });
        return;
      }

      if (!attempt?.deadlineAt) {
        throw new Error("The server did not return a valid attempt deadline.");
      }

      deadline.current = new Date(attempt.deadlineAt).getTime();

      if (
        !Number.isFinite(deadline.current) ||
        deadline.current <= Date.now()
      ) {
        alert("Your assessment time has ended.");
        return;
      }

      // Server answers are combined with any newer local backup.
      const serverAnswers = {};

      (attempt.answers || []).forEach((answer) => {
        serverAnswers[String(answer.questionId)] =
          answer.selectedAnswer;
      });

      const validIds = new Set(
        questions.map((question) => String(question._id))
      );

      const restoredAnswers = {
        ...serverAnswers,
        ...answersRef.current,
      };

      Object.keys(restoredAnswers).forEach((questionId) => {
        if (!validIds.has(questionId)) {
          delete restoredAnswers[questionId];
        }
      });

      const questionIndex = Math.min(
        Math.max(
          0,
          Number(attempt.currentQuestionIndex) || currentRef.current
        ),
        questions.length - 1
      );

      setAnswers(restoredAnswers);
      answersRef.current = restoredAnswers;

      setCurrent(questionIndex);
      currentRef.current = questionIndex;

      try {
        await document.documentElement.requestFullscreen?.();
      } catch (error) {
        console.warn("Fullscreen unavailable:", error);
      }

      setTimeLeft(
        Math.max(
          0,
          Math.ceil((deadline.current - Date.now()) / 1000)
        )
      );

      setStarted(true);
      setShowCheck(false);
      setResumeAvailable(false);
      setViolation("");
    } catch (error) {
      if (error.response?.data?.status === "completed") {
        const attempt = error.response.data.attempt;

        if (attempt) {
          setResult({
            score: attempt.score,
            submission: attempt,
          });
        }

        return;
      }

      alert(
        error.response?.data?.message ||
          error.message ||
          "Could not start or resume the assessment."
      );
    }
  };

  // Return to fullscreen after a warning.
  const resume = async () => {
    try {
      await document.documentElement.requestFullscreen?.();
      setViolation("");
    } catch (error) {
      console.warn("Could not enter fullscreen:", error);
    }
  };

  const q = questions[current];

  const setAnswer = (value) => {
    if (!q) return;

    setAnswers((previous) => ({
      ...previous,
      [q._id]: value,
    }));
  };

  if (loadError) {
    return (
      <div className="assessment-page">
        <h2>{loadError}</h2>
        <Link to="/assessment">Back to Assessments</Link>
      </div>
    );
  }

  if (!assessment || attemptLoading) {
    return (
      <div className="assessment-page">
        <p>Loading assessment...</p>
      </div>
    );
  }

  const maxMcqScore = questions
    .filter((question) => question.type === "mcq")
    .reduce(
      (total, question) => total + (Number(question.marks) || 0),
      0
    );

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
            MCQ Score: {result.score ?? 0} / {maxMcqScore}
          </h3>

          {questions.some((question) => question.type === "coding") && (
            <p>
              Coding answers are saved but not graded automatically.
            </p>
          )}

          <p>You have already used your attempt for this assessment.</p>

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
                Time left: {Math.floor((timeLeft ?? 0) / 60)}:
                {String((timeLeft ?? 0) % 60).padStart(2, "0")}
              </h3>

              {timeLeft !== null && timeLeft <= 60 && (
                <p className="warning-text">
                  Less than 1 minute left!
                </p>
              )}
            </>
          )}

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
                <p>Duration: {assessment.duration} Minutes</p>
                <p>Opens: {when(assessment.startsAt)}</p>
                <p>Closes: {when(assessment.expiresAt)}</p>

                {resumeAvailable && (
                  <div className="assessment-status resume">
                    <h3>Previous Attempt Found</h3>
                    <p>
                      Your previous attempt is still in progress.
                      Complete the camera check to resume with your
                      saved answers and remaining time.
                    </p>
                  </div>
                )}

                {!resumeAvailable && hasInvalidDates && (
                  <div className="assessment-status invalid">
                    <h3>Assessment Date Not Available</h3>
                    <p>
                      The assessment start or expiry date is missing
                      or invalid. Please contact your interviewer.
                    </p>
                  </div>
                )}

                {!resumeAvailable && isUpcoming && (
                  <div className="assessment-status upcoming">
                    <h3>Assessment Not Started Yet</h3>
                    <p>
                      This assessment will open on{" "}
                      {when(assessment.startsAt)}.
                    </p>
                  </div>
                )}

                {!resumeAvailable && isExpired && (
                  <div className="assessment-status expired">
                    <h3>Assessment Expired</h3>
                    <p>
                      The deadline for this assessment has passed.
                      You can no longer start this test.
                    </p>
                    <p>Expiry date: {when(assessment.expiresAt)}</p>
                  </div>
                )}

                {isOpen && !hasQuestions && (
                  <div className="assessment-status invalid">
                    <h3>Questions Not Available</h3>
                    <p>
                      The interviewer has not added questions to
                      this assessment yet.
                    </p>
                  </div>
                )}

                {(isOpen || resumeAvailable) && hasQuestions && !showCheck && (
                  <>
                    <div className="precheck-instructions">
                      <h4>Before starting:</h4>
                      <p>✓ Allow camera permission</p>
                      <p>✓ Keep your face visible</p>
                      <p>✓ Ensure a stable internet connection</p>
                    </div>

                    <button onClick={() => setShowCheck(true)}>
                      {resumeAvailable
                        ? "Continue to resume attempt"
                        : "Continue to camera check"}
                    </button>
                  </>
                )}

                <div className="result-actions">
                  <Link to="/assessment">Back to Assessments</Link>
                </div>
              </div>
            ) : (
              <div className="question-sidebar">
                <h3>Questions</h3>

                <div className="question-numbers">
                  {questions.map((item, index) => (
                    <button
                      key={item._id}
                      className={
                        current === index
                          ? "question-btn active-question"
                          : "question-btn"
                      }
                      onClick={() => setCurrent(index)}
                    >
                      Q{index + 1}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {showCheck && !started && (isOpen || resumeAvailable) && (
              <div className="assessment-precheck">
                <WebcamBox
                  onReady={setCameraReady}
                  started={false}
                  onContinue={start}
                  onClose={() => {
                    setShowCheck(false);
                    setCameraReady(false);
                  }}
                />
              </div>
            )}

            {started && q && (
              <>
                <div className="proctoring-panel">
                  <WebcamBox
                    onReady={setCameraReady}
                    started={true}
                  />
                </div>

                <div className="question-panel">
                  <h2>Question {current + 1}</h2>

                  <p>{q.questionText}</p>

                  {q.type === "mcq" ? (
                    (q.options || []).filter(Boolean).map(
                      (option, index) => (
                        <label key={index} className="option">
                          <input
                            type="radio"
                            name={q._id}
                            checked={answers[q._id] === option}
                            onChange={() => setAnswer(option)}
                          />
                          <span>{option}</span>
                        </label>
                      )
                    )
                  ) : (
                    <textarea
                      className="code-editor"
                      placeholder="Write your code here"
                      value={answers[q._id] || ""}
                      onChange={(event) =>
                        setAnswer(event.target.value)
                      }
                    />
                  )}

                  <div className="navigation-buttons">
                    <button
                      disabled={current === 0}
                      onClick={() =>
                        setCurrent((value) => value - 1)
                      }
                    >
                      Previous
                    </button>

                    {current < questions.length - 1 ? (
                      <button
                        onClick={() =>
                          setCurrent((value) => value + 1)
                        }
                      >
                        Next
                      </button>
                    ) : (
                      <button
                        onClick={submit}
                        disabled={submitting.current}
                      >
                        Submit Test
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default Assessment;