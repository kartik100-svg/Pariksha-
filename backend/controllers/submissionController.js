import Assessment from "../models/Assessment.js";
import Question from "../models/Question.js";
import Submission from "../models/Submission.js";

const GRACE_MS = 30000; // lets the auto-submit arrive at closing time
const TAKEN = "You have already taken this test";

// ignore stray spaces and capital letters
const clean = (value) => String(value ?? "").trim().toLowerCase();

export const submitAssessment = async (req, res) => {
  try {
    const { assessmentId, answers = [] } = req.body;
    const studentId = req.user._id || req.user.id;

    const test = await Assessment.findById(assessmentId);
    if (!test) {
      return res.status(404).json({ message: "Test not found" });
    }

    const email = String(req.user.email || "").toLowerCase();
    if (test.allowedEmails?.length && !test.allowedEmails.includes(email)) {
      return res.status(403).json({ message: "This test is not assigned to you" });
    }

    const now = Date.now();
    if (
      !test.startsAt ||
      !test.expiresAt ||
      now < test.startsAt.getTime() ||
      now > test.expiresAt.getTime() + GRACE_MS
    ) {
      return res.status(403).json({ message: "This test is not open" });
    }

    if (await Submission.exists({ studentId, assessmentId })) {
      return res.status(409).json({ message: TAKEN });
    }

    // score from the database, counting each question only once
    const questions = await Question.find({ assessmentId });
    const chosen = new Map(
      answers.map((a) => [String(a.questionId), a.selectedAnswer])
    );

    let score = 0;
    const saved = [];

    for (const q of questions) {
      const selectedAnswer = chosen.get(String(q._id));
      if (selectedAnswer === undefined) continue;

      saved.push({ questionId: q._id, selectedAnswer });

      if (q.type === "mcq" && clean(selectedAnswer) === clean(q.correctAnswer)) {
        score += Number(q.marks) || 0;
      }
    }

    const submission = await Submission.create({
      studentId,
      assessmentId,
      answers: saved,
      score,
    });

    res.status(201).json({ message: "Test submitted", score, submission });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: TAKEN });
    }
    console.error("Submit error:", error);
    res.status(500).json({ message: "Submission failed" });
  }
};

export const getMyResults = async (req, res) => {
  try {
    const results = await Submission.find({ studentId: req.user._id })
      .populate("assessmentId", "title type totalMarks");

    // maximum score = marks of the auto-graded (MCQ) questions in each test
    const ids = results.map((r) => r.assessmentId?._id).filter(Boolean);
    const questions = await Question.find(
      { assessmentId: { $in: ids }, type: "mcq" },
      "assessmentId marks"
    );

    const maxScores = {};
    for (const q of questions) {
      const key = String(q.assessmentId);
      maxScores[key] = (maxScores[key] || 0) + (Number(q.marks) || 0);
    }

    res.status(200).json({
      results: results.map((r) => ({
        ...r.toObject(),
        maxScore: maxScores[String(r.assessmentId?._id)] || 0,
      })),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};