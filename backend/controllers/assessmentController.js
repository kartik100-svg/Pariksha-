import Assessment from "../models/Assessment.js";

const STAFF_ROLES = ["admin", "interviewer"];

export const createAssessment = async (req, res) => {
  try {
    if (!STAFF_ROLES.includes(req.user.role)) {
      return res.status(403).json({
        message: "Only interviewers can create assessments",
      });
    }

    const {
      title,
      description,
      type,
      duration,
      totalMarks,
      questionLimit,
      startsAt,
      expiresAt,
      allowedEmails = [],
    } = req.body;

    if (
      !title ||
      !duration ||
      totalMarks === undefined ||
      questionLimit === undefined ||
      !startsAt ||
      !expiresAt
    ) {
      return res.status(400).json({
        message:
          "Title, duration, total marks, question limit, start time and last time are required",
      });
    }

    const limit = Number(questionLimit);

    if (!Number.isInteger(limit) || limit < 1 || limit > 500) {
      return res.status(400).json({
        message: "Question limit must be between 1 and 500",
      });
    }

    if (Number(duration) < 1 || Number(totalMarks) < 1) {
      return res.status(400).json({
        message: "Duration and total marks must be at least 1",
      });
    }

    if (new Date(expiresAt) <= new Date(startsAt)) {
      return res.status(400).json({
        message: "Last time must be after the start time",
      });
    }

    const assessment = await Assessment.create({
      title: title.trim(),
      description,
      type,
      duration: Number(duration),
      totalMarks: Number(totalMarks),
      questionLimit: limit,
      startsAt,
      expiresAt,
      allowedEmails,
      createdBy: req.user._id,
    });

    return res.status(201).json({
      message: "Assessment created successfully",
      assessment,
    });
  } catch (error) {
    console.error("Create assessment error:", error);

    return res.status(500).json({
      message: error.message,
    });
  }
};

export const getAssessments = async (req, res) => {
  try {
    let assessments = [];

    if (STAFF_ROLES.includes(req.user.role)) {
      assessments = await Assessment.find({
        createdBy: req.user._id,
      })
        .populate("createdBy", "name email role")
        .sort({ createdAt: -1 });
    } else if (req.user.role === "student") {
      const email = String(req.user.email || "").toLowerCase();

      const allAssessments = await Assessment.find({
        createdBy: { $exists: true, $ne: null },
        $or: [
          { allowedEmails: { $size: 0 } },
          { allowedEmails: { $exists: false } },
          { allowedEmails: email },
        ],
      })
        .select("-allowedEmails")
        .populate("createdBy", "name email role")
        .sort({ createdAt: -1 });

      assessments = allAssessments.filter((assessment) =>
        STAFF_ROLES.includes(assessment.createdBy?.role)
      );
    } else {
      return res.status(403).json({
        message: "Access denied",
      });
    }

    return res.status(200).json({
      assessments,
    });
  } catch (error) {
    console.error("Get assessments error:", error);

    return res.status(500).json({
      message: error.message,
    });
  }
};