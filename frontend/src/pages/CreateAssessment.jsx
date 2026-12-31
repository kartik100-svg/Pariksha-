import { useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../services/api";
import "./Forms.css";

const emptyForm = {
  title: "",
  description: "",
  type: "mcq",
  duration: "",
  totalMarks: "",
  questionLimit: "",
  startsAt: "",
  expiresAt: "",
  emails: "",
};

function CreateAssessment() {
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const navigate = useNavigate();

  const change = (field) => (e) => {
    setForm((prev) => ({
      ...prev,
      [field]: e.target.value,
    }));
  };

  const handleCreate = async (e) => {
    e.preventDefault();

    if (saving) return;

    // "required" alone accepts a value made of only spaces.
    if (!form.title.trim() || !form.description.trim()) {
      alert("Title and description are required");
      return;
    }

    const startDate = new Date(form.startsAt);
    const lastDate = new Date(form.expiresAt);

    if (
      Number.isNaN(startDate.getTime()) ||
      Number.isNaN(lastDate.getTime())
    ) {
      alert("Start and last date and time are required");
      return;
    }

    if (lastDate <= new Date()) {
      alert("Last date and time must be in the future");
      return;
    }

    if (lastDate <= startDate) {
      alert("End time must be after the start time");
      return;
    }

    const questionLimit = Number(form.questionLimit);

    if (
      !Number.isInteger(questionLimit) ||
      questionLimit < 1 ||
      questionLimit > 500
    ) {
      alert("Enter a question limit between 1 and 500");
      return;
    }

    const { emails, ...details } = form;

    const allowedEmails = [
      ...new Set(
        emails
          .toLowerCase()
          .split(/[\s,;]+/)
          .filter(Boolean)
      ),
    ];

    const wrong = allowedEmails.find(
      (x) => !/^[^@]+@[^@]+\.[^@]+$/.test(x)
    );

    if (wrong) {
      alert(`This is not a valid email: ${wrong}`);
      return;
    }

    if (
      !allowedEmails.length &&
      !window.confirm(
        "No emails added. Let every student take this test?"
      )
    ) {
      return;
    }

    setSaving(true);

    try {
      const res = await API.post("/assessments", {
        ...details,
        allowedEmails,
        title: form.title.trim(),
        description: form.description.trim(),
        duration: Number(form.duration),
        totalMarks: Number(form.totalMarks),
        questionLimit,
        startsAt: startDate.toISOString(),
        expiresAt: lastDate.toISOString(),
      });

      alert("Assessment Created Successfully");

      navigate(
        `/add-question?assessment=${res.data.assessment._id}`
      );
    } catch (error) {
      console.log(error.response?.data || error.message);

      alert(
        error.response?.data?.message ||
          "Assessment Creation Failed"
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pk-page">
      <h2>Create Assessment</h2>

      <form className="pk-form" onSubmit={handleCreate}>
        <label className="full">
          Assessment title
          <input
            type="text"
            required
            value={form.title}
            onChange={change("title")}
          />
        </label>

        <label className="full">
          Description
          <textarea
            required
            value={form.description}
            onChange={change("description")}
          />
        </label>

        <label className="full">
          Type
          <select
            required
            value={form.type}
            onChange={change("type")}
          >
            <option value="mcq">MCQ</option>
            <option value="coding">Coding</option>
          </select>
        </label>

        <label>
          Duration (minutes)
          <input
            type="number"
            required
            min="1"
            value={form.duration}
            onChange={change("duration")}
          />
        </label>

        <label>
          Total marks
          <input
            type="number"
            required
            min="1"
            value={form.totalMarks}
            onChange={change("totalMarks")}
          />
        </label>

        <label className="full">
          Number of questions
          <input
            type="number"
            required
            min="1"
            max="500"
            placeholder="e.g. 10"
            value={form.questionLimit}
            onChange={change("questionLimit")}
          />
          <small>
            You can add up to this number of questions to the assessment.
          </small>
        </label>

        <label className="full">
          Start date and time
          <input
            type="datetime-local"
            required
            value={form.startsAt}
            onChange={change("startsAt")}
          />
        </label>

        <label className="full">
          Last date and time
          <input
            type="datetime-local"
            required
            min={form.startsAt}
            value={form.expiresAt}
            onChange={change("expiresAt")}
          />
        </label>

        <label className="full">
          Who can take this test (student emails)
          <textarea
            placeholder="Paste student emails separated by commas, spaces or new lines. Leave empty for all students."
            value={form.emails}
            onChange={change("emails")}
          />
        </label>

        <button
          className="pk-submit"
          type="submit"
          disabled={saving}
        >
          {saving ? "Creating..." : "Create Assessment"}
        </button>
      </form>
    </div>
  );
}

export default CreateAssessment;