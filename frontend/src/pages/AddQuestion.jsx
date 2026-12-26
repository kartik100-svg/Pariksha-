import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../services/api";
import "./Forms.css";

const blankOptions = ["", "", "", ""];

function AddQuestion() {
  const [assessments, setAssessments] = useState([]);

  const [assessmentId, setAssessmentId] = useState(
    () =>
      new URLSearchParams(window.location.search).get("assessment") || ""
  );

  const [questionText, setQuestionText] = useState("");
  const [options, setOptions] = useState(blankOptions);
  const [correct, setCorrect] = useState("");
  const [marks, setMarks] = useState(1);
  const [type, setType] = useState("mcq");

  const [questionCount, setQuestionCount] = useState(0);
  const [loadingCount, setLoadingCount] = useState(false);
  const [saving, setSaving] = useState(false);

  const navigate = useNavigate();

  useEffect(() => {
    API.get("/assessments")
      .then((res) => {
        setAssessments(res.data.assessments || []);
      })
      .catch(() => {
        alert("Could not load your assessments");
      });
  }, []);

  useEffect(() => {
    if (!assessmentId) {
      setQuestionCount(0);
      return;
    }

    let cancelled = false;

    const fetchQuestionCount = async () => {
      setLoadingCount(true);

      try {
        const res = await API.get(`/questions/${assessmentId}`);

        if (!cancelled) {
          setQuestionCount(
            (res.data.questions || []).length
          );
        }
      } catch (error) {
        console.error(
          "Could not load question count:",
          error.response?.data || error.message
        );

        if (!cancelled) {
          alert("Could not load questions for this assessment");
        }
      } finally {
        if (!cancelled) {
          setLoadingCount(false);
        }
      }
    };

    fetchQuestionCount();

    return () => {
      cancelled = true;
    };
  }, [assessmentId]);

  const selectedAssessment = assessments.find(
    (a) => a._id === assessmentId
  );

  const questionLimit = Number(
    selectedAssessment?.questionLimit || 0
  );

  const remainingQuestions = Math.max(
    questionLimit - questionCount,
    0
  );

  const isComplete =
    questionLimit > 0 && questionCount >= questionLimit;

  const setOption = (index, value) => {
    setOptions((prev) =>
      prev.map((option, i) =>
        i === index ? value : option
      )
    );
  };

  const describe = (assessment) =>
    assessment.expiresAt
      ? `${assessment.title} (last date: ${new Date(
          assessment.expiresAt
        ).toLocaleString("en-IN", {
          dateStyle: "medium",
          timeStyle: "short",
        })})`
      : `${assessment.title} (no last date)`;

  const resetQuestionForm = () => {
    setQuestionText("");
    setOptions(blankOptions);
    setCorrect("");
    setMarks(1);
  };

  const handleAddQuestion = async (e) => {
    e.preventDefault();

    if (saving || loadingCount || isComplete) return;

    if (!assessmentId) {
      alert("Please select an assessment");
      return;
    }

    if (!selectedAssessment) {
      alert("Assessment not found. Please reload the page.");
      return;
    }

    if (!questionLimit) {
      alert(
        "This assessment does not have a question limit. Please update or recreate it."
      );
      return;
    }

    const trimmed = options.map((option) => option.trim());

    if (type === "mcq") {
      if (
        trimmed.some((option) => !option) ||
        new Set(trimmed).size !== 4
      ) {
        alert("Enter four different options");
        return;
      }

      if (correct === "") {
        alert("Please select the correct answer");
        return;
      }
    }

    if (!questionText.trim()) {
      alert("Please enter the question");
      return;
    }

    if (Number(marks) < 1) {
      alert("Marks must be at least 1");
      return;
    }

    setSaving(true);

    try {
      await API.post("/questions", {
        assessmentId,
        questionText: questionText.trim(),
        options: type === "mcq" ? trimmed : [],
        correctAnswer:
          type === "mcq" ? trimmed[Number(correct)] : "",
        marks: Number(marks),
        type,
      });

      const newCount = questionCount + 1;

      setQuestionCount(newCount);
      resetQuestionForm();

      if (newCount >= questionLimit) {
        alert(
          "Question limit reached! You can now finish adding questions."
        );
      } else {
        alert(
          `Question added successfully! ${questionLimit - newCount} question(s) remaining.`
        );
      }
    } catch (error) {
      console.log(error.response?.data || error.message);

      alert(
        error.response?.data?.message ||
          "Failed to Add Question"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleFinish = () => {
    if (!isComplete) {
      alert(
        `You still need to add ${remainingQuestions} question(s).`
      );
      return;
    }

    if (
      window.confirm(
        "You have added all questions. Finish adding questions and return to the dashboard?"
      )
    ) {
      navigate("/dashboard");
    }
  };

  return (
    <div className="pk-page">
      <h2>Add Questions</h2>

      <form
        className="pk-form"
        onSubmit={handleAddQuestion}
      >
        <label className="full">
          Assessment
          <select
            required
            value={assessmentId}
            onChange={(e) => {
              setAssessmentId(e.target.value);
              resetQuestionForm();
            }}
          >
            <option value="">Choose a test</option>

            {assessments.map((assessment) => (
              <option
                key={assessment._id}
                value={assessment._id}
              >
                {describe(assessment)}
              </option>
            ))}
          </select>
        </label>

        {assessmentId && selectedAssessment && (
          <div className="full question-progress">
            <div className="question-progress-info">
              <span>Questions added</span>

              <strong>
                {questionCount} / {questionLimit || "Not set"}
              </strong>
            </div>

            {questionLimit > 0 && (
              <>
                <div className="question-progress-track">
                  <div
                    className="question-progress-fill"
                    style={{
                      width: `${Math.min(
                        (questionCount / questionLimit) * 100,
                        100
                      )}%`,
                    }}
                  />
                </div>

                <small>
                  {isComplete
                    ? "All questions have been added."
                    : `${remainingQuestions} question(s) remaining`}
                </small>
              </>
            )}
          </div>
        )}

        {isComplete ? (
          <div className="full question-completed">
            <h3>All Questions Added!</h3>
            <p>
              You have successfully added all {questionLimit} questions
              for this assessment.
            </p>

            <button
              className="pk-submit"
              type="button"
              onClick={handleFinish}
            >
              Finish Adding Questions
            </button>
          </div>
        ) : (
          <>
            <label className="full">
              Question
              <textarea
                required
                value={questionText}
                onChange={(e) =>
                  setQuestionText(e.target.value)
                }
              />
            </label>

            {type === "mcq" && (
              <>
                {options.map((value, index) => (
                  <label key={index}>
                    Option {index + 1}
                    <input
                      type="text"
                      required
                      value={value}
                      onChange={(e) =>
                        setOption(index, e.target.value)
                      }
                    />
                  </label>
                ))}

                <label className="full">
                  Correct answer
                  <select
                    required
                    value={correct}
                    onChange={(e) =>
                      setCorrect(e.target.value)
                    }
                  >
                    <option value="">
                      Choose the correct option
                    </option>

                    {options.map((value, index) =>
                      value.trim() ? (
                        <option key={index} value={index}>
                          Option {index + 1}: {value}
                        </option>
                      ) : null
                    )}
                  </select>
                </label>
              </>
            )}

            <label>
              Marks
              <input
                type="number"
                required
                min="1"
                value={marks}
                onChange={(e) =>
                  setMarks(e.target.value)
                }
              />
            </label>

            <label>
              Type
              <select
                value={type}
                onChange={(e) =>
                  setType(e.target.value)
                }
              >
                <option value="mcq">MCQ</option>
                <option value="coding">Coding</option>
              </select>
            </label>

            <button
              className="pk-submit"
              type="submit"
              disabled={
                saving ||
                loadingCount ||
                !assessmentId ||
                !questionLimit ||
                isComplete
              }
            >
              {saving
                ? "Adding..."
                : loadingCount
                ? "Loading..."
                : "Add Question"}
            </button>
          </>
        )}
      </form>
    </div>
  );
}

export default AddQuestion;