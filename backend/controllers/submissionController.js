import mongoose from "mongoose";
import Assessment from "../models/Assessment.js";
import Question from "../models/Question.js";
import Submission from "../models/Submission.js";

const GRACE_MS = 30000;
const TAKEN = "You have already taken this test";

const clean = (value) =>
  String(value ?? "").trim().toLowerCase();

const getStudentId = (req) => req.user?._id || req.user?.id;

const isAssigned = (assessment, email) => {
  const allowedEmails = assessment.allowedEmails || [];

  if (!allowedEmails.length) return true;

  return allowedEmails.some(
    (allowedEmail) =>
      clean(allowedEmail) === clean(email)
  );
};

const getSavedAnswers = (answers = []) =>
  answers.map((answer) => ({
    questionId: answer.questionId,
    selectedAnswer: String(answer.selectedAnswer ?? ""),
  }));

// True only when both dates are valid and now is inside them.
const isWindowOpen = ({ startsAt, expiresAt }) => {
  const start = startsAt ? new Date(startsAt).getTime() : NaN;
  const end = expiresAt ? new Date(expiresAt).getTime() : NaN;
  const now = Date.now();

  // Any comparison with NaN is false.
  return now >= start && now < end;
};

// Score using questions stored in the database.
const calculateScore = async (assessmentId, answers) => {
  const questions = await Question.find({ assessmentId });

  const chosen = new Map(
    answers.map((answer) => [
      String(answer.questionId),
      answer.selectedAnswer,
    ])
  );

  let score = 0;
  const saved = [];

  for (const question of questions) {
    const selectedAnswer = chosen.get(String(question._id));

    if (selectedAnswer === undefined) continue;

    saved.push({
      questionId: question._id,
      selectedAnswer: String(selectedAnswer),
    });

    if (
      question.type === "mcq" &&
      clean(selectedAnswer) === clean(question.correctAnswer)
    ) {
      score += Number(question.marks) || 0;
    }
  }

  return { score, saved };
};

// Finalize an attempt using its already-saved answers.
const completeAttempt = async (attempt) => {
  if (attempt.status === "completed") return attempt;

  const { score, saved } = await calculateScore(
    attempt.assessmentId,
    getSavedAnswers(attempt.answers)
  );

  const updated = await Submission.findOneAndUpdate(
    {
      _id: attempt._id,
      status: "in_progress",
    },
    {
      $set: {
        answers: saved,
        score,
        status: "completed",
        submittedAt: new Date(),
      },
    },
    { new: true }
  );

  return updated || Submission.findById(attempt._id);
};

// POST /submissions/start/:assessmentId
export const startAssessment = async (req, res) => {
  try {
    const { assessmentId } = req.params;
    const studentId = getStudentId(req);

    if (!mongoose.isValidObjectId(assessmentId)) {
      return res.status(400).json({ message: "Invalid assessment ID" });
    }

    const assessment = await Assessment.findById(assessmentId);

    if (!assessment) {
      return res.status(404).json({ message: "Assessment not found" });
    }

    if (!isAssigned(assessment, req.user.email)) {
      return res.status(403).json({
        message: "This assessment is not assigned to you",
      });
    }

    // Check for an existing attempt first.
    let attempt = await Submission.findOne({
      studentId,
      assessmentId,
    });

    if (attempt) {
      // Legacy submissions without a status are treated as completed.
      if (attempt.status !== "in_progress") {
        return res.status(409).json({
          status: "completed",
          message: TAKEN,
          attempt,
        });
      }

      if (
        !attempt.deadlineAt ||
        Date.now() >= new Date(attempt.deadlineAt).getTime()
      ) {
        attempt = await completeAttempt(attempt);

        return res.status(409).json({
          status: "completed",
          message: TAKEN,
          attempt,
        });
      }

      // Resuming also requires the assessment to be open.
      if (!isWindowOpen(assessment)) {
        return res.status(403).json({
          message: "This assessment is not currently open",
        });
      }

      // Return the same attempt. Never reset its timer.
      return res.status(200).json({
        status: "in_progress",
        message: "Resuming your previous attempt",
        attempt,
      });
    }

    // A new attempt must be inside the assessment window.
    const now = new Date();
    const startTime = assessment.startsAt
      ? new Date(assessment.startsAt)
      : null;
    const endTime = assessment.expiresAt
      ? new Date(assessment.expiresAt)
      : null;

    if (
      !startTime ||
      !endTime ||
      Number.isNaN(startTime.getTime()) ||
      Number.isNaN(endTime.getTime()) ||
      endTime <= startTime ||
      now < startTime ||
      now >= endTime
    ) {
      return res.status(403).json({
        message: "This assessment is not currently open",
      });
    }

    const duration = Number(assessment.duration);

    if (!Number.isFinite(duration) || duration <= 0) {
      return res.status(400).json({
        message: "Invalid assessment duration",
      });
    }

    const questionsExist = await Question.exists({ assessmentId });

    if (!questionsExist) {
      return res.status(400).json({
        message: "This assessment has no questions",
      });
    }

    const deadlineAt = new Date(
      Math.min(
        now.getTime() + duration * 60 * 1000,
        endTime.getTime()
      )
    );

    try {
      attempt = await Submission.create({
        studentId,
        assessmentId,
        answers: [],
        score: 0,
        status: "in_progress",
        startedAt: now,
        deadlineAt,
        currentQuestionIndex: 0,
      });
    } catch (error) {
      // Another request may have created the attempt at the same time.
      if (error.code === 11000) {
        attempt = await Submission.findOne({
          studentId,
          assessmentId,
        });

        if (attempt?.status === "in_progress") {
          return res.status(200).json({
            status: "in_progress",
            message: "Resuming your previous attempt",
            attempt,
          });
        }

        return res.status(409).json({
          status: "completed",
          message: TAKEN,
          attempt,
        });
      }

      throw error;
    }

    return res.status(201).json({
      status: "in_progress",
      message: "Assessment started",
      attempt,
    });
  } catch (error) {
    console.error("Start assessment error:", error);
    return res.status(500).json({
      message: "Could not start assessment",
    });
  }
};

// GET /submissions/:assessmentId/attempt
export const getMyAttempt = async (req, res) => {
  try {
    const { assessmentId } = req.params;
    const studentId = getStudentId(req);

    if (!mongoose.isValidObjectId(assessmentId)) {
      return res.status(400).json({ message: "Invalid assessment ID" });
    }

    let attempt = await Submission.findOne({
      studentId,
      assessmentId,
    });

    if (!attempt) {
      return res.status(200).json({
        status: "not_started",
        attempt: null,
      });
    }

    if (
      attempt.status === "in_progress" &&
      (
        !attempt.deadlineAt ||
        Date.now() >= new Date(attempt.deadlineAt).getTime()
      )
    ) {
      attempt = await completeAttempt(attempt);
    }

    if (attempt.status !== "in_progress") {
      return res.status(200).json({
        status: "completed",
        attempt,
      });
    }

    return res.status(200).json({
      status: "in_progress",
      attempt,
    });
  } catch (error) {
    console.error("Get attempt error:", error);
    return res.status(500).json({
      message: "Could not load your attempt",
    });
  }
};

// PATCH /submissions/:assessmentId/progress
export const saveProgress = async (req, res) => {
  try {
    const { assessmentId } = req.params;
    const studentId = getStudentId(req);
    const {
      answers = [],
      currentQuestionIndex = 0,
    } = req.body;

    if (!mongoose.isValidObjectId(assessmentId)) {
      return res.status(400).json({ message: "Invalid assessment ID" });
    }

    if (!Array.isArray(answers)) {
      return res.status(400).json({ message: "Invalid answers" });
    }

    const attempt = await Submission.findOne({
      studentId,
      assessmentId,
    });

    if (!attempt) {
      return res.status(404).json({
        message: "No active attempt found",
      });
    }

    if (attempt.status !== "in_progress") {
      return res.status(409).json({
        status: "completed",
        message: TAKEN,
      });
    }

    if (
      !attempt.deadlineAt ||
      Date.now() >= new Date(attempt.deadlineAt).getTime()
    ) {
      await completeAttempt(attempt);

      return res.status(409).json({
        status: "completed",
        message: "Your assessment time has ended",
      });
    }

    const questions = await Question.find(
      { assessmentId },
      "_id"
    );

    const validQuestionIds = new Set(
      questions.map((question) => String(question._id))
    );

    const uniqueAnswers = new Map();

    for (const answer of answers) {
      if (
        !answer?.questionId ||
        !mongoose.isValidObjectId(answer.questionId) ||
        !validQuestionIds.has(String(answer.questionId))
      ) {
        continue;
      }

      uniqueAnswers.set(String(answer.questionId), {
        questionId: answer.questionId,
        selectedAnswer: String(answer.selectedAnswer ?? ""),
      });
    }

    const index = Number(currentQuestionIndex);

    const safeIndex =
      Number.isInteger(index) && index >= 0
        ? index
        : 0;

    const updated = await Submission.findOneAndUpdate(
      {
        _id: attempt._id,
        status: "in_progress",
        deadlineAt: { $gt: new Date() },
      },
      {
        $set: {
          answers: [...uniqueAnswers.values()],
          currentQuestionIndex: safeIndex,
        },
      },
      { new: true }
    );

    if (!updated) {
      return res.status(409).json({
        message: "Your attempt is no longer active",
      });
    }

    return res.status(200).json({
      message: "Progress saved",
      attempt: updated,
    });
  } catch (error) {
    console.error("Save progress error:", error);
    return res.status(500).json({
      message: "Could not save your progress",
    });
  }
};

// POST /submissions
export const submitAssessment = async (req, res) => {
  try {
    const { assessmentId, answers } = req.body;
    const studentId = getStudentId(req);

    if (!mongoose.isValidObjectId(assessmentId)) {
      return res.status(400).json({ message: "Invalid assessment ID" });
    }

    const attempt = await Submission.findOne({
      studentId,
      assessmentId,
    });

    if (!attempt) {
      return res.status(403).json({
        message: "Start the assessment before submitting",
      });
    }

    // Repeated submission requests return the same completed result.
    if (attempt.status === "completed") {
      return res.status(200).json({
        message: TAKEN,
        score: attempt.score,
        submission: attempt,
      });
    }

    if (
      !attempt.deadlineAt ||
      Date.now() > new Date(attempt.deadlineAt).getTime() + GRACE_MS
    ) {
      const completed = await completeAttempt(attempt);

      return res.status(200).json({
        message: "Assessment time ended",
        score: completed.score,
        submission: completed,
      });
    }

    const assessment = await Assessment.findById(assessmentId);

    if (!assessment) {
      return res.status(404).json({ message: "Assessment not found" });
    }

    if (!isAssigned(assessment, req.user.email)) {
      return res.status(403).json({
        message: "This assessment is not assigned to you",
      });
    }

    // Use the latest answers sent by the client.
    const incomingAnswers = Array.isArray(answers)
      ? answers
      : attempt.answers;

    const { score, saved } = await calculateScore(
      assessmentId,
      getSavedAnswers(incomingAnswers)
    );

    // Only one request can change an in-progress attempt to completed.
    const submission = await Submission.findOneAndUpdate(
      {
        _id: attempt._id,
        status: "in_progress",
      },
      {
        $set: {
          answers: saved,
          score,
          status: "completed",
          submittedAt: new Date(),
        },
      },
      { new: true }
    );

    if (!submission) {
      const existing = await Submission.findById(attempt._id);

      return res.status(200).json({
        message: TAKEN,
        score: existing?.score || 0,
        submission: existing,
      });
    }

    return res.status(200).json({
      message: "Test submitted",
      score: submission.score,
      submission,
    });
  } catch (error) {
    console.error("Submit error:", error);
    return res.status(500).json({
      message: "Submission failed",
    });
  }
};

export const getMyResults = async (req, res) => {
  try {
    const studentId = getStudentId(req);

    const results = await Submission.find({
      studentId,
      status: "completed",
    }).populate("assessmentId", "title type totalMarks");

    const ids = results
      .map((result) => result.assessmentId?._id)
      .filter(Boolean);

    const questions = await Question.find(
      { assessmentId: { $in: ids }, type: "mcq" },
      "assessmentId marks"
    );

    const maxScores = {};

    for (const question of questions) {
      const key = String(question.assessmentId);
      maxScores[key] =
        (maxScores[key] || 0) + (Number(question.marks) || 0);
    }

    return res.status(200).json({
      results: results.map((result) => ({
        ...result.toObject(),
        maxScore:
          maxScores[String(result.assessmentId?._id)] || 0,
      })),
    });
  } catch (error) {
    console.error("Get results error:", error);
    return res.status(500).json({
      message: "Could not load results",
    });
  }
};