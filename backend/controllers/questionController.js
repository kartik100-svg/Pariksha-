import Question from "../models/Question.js";
import Assessment from "../models/Assessment.js";

const STAFF_ROLES = ["admin", "interviewer"];

export const createQuestion = async (req, res) => {
  try {
    if (!STAFF_ROLES.includes(req.user.role)) {
      return res.status(403).json({ message: "Only interviewers can add questions" });
    }

    const question = await Question.create(req.body);
    res.status(201).json({ message: "Question created successfully", question });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getQuestionsByAssessment = async (req, res) => {
  try {
    const isStaff = STAFF_ROLES.includes(req.user.role);
    const assessment = await Assessment.findById(req.params.assessmentId);

    if (!assessment) {
      return res.status(404).json({ message: "Assessment not found" });
    }
    if (!isStaff && assessment.expiresAt && assessment.expiresAt <= new Date()) {
      return res.status(403).json({ message: "This test is closed" });
    }

    // students must not receive the answers
    const questions = await Question.find({ assessmentId: assessment._id })
      .select(isStaff ? "" : "-correctAnswer");

    res.status(200).json({ questions });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};