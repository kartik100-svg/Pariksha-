
import Assessment from "../models/Assessment.js";

export const createAssessment = async (req, res) => {
  try {
    if (req.user.role !== "interviewer") {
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
    } = req.body;

    if (!title || !duration || totalMarks === undefined) {
      return res.status(400).json({
        message: "Title, duration and total marks are required",
      });
    }

    const assessment = await Assessment.create({
      title,
      description,
      type,
      duration,
      totalMarks,
      createdBy: req.user._id,
    });

    res.status(201).json({
      message: "Assessment created successfully",
      assessment,
    });

  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};


export const getAssessments = async (req, res) => {
  try {
    let assessments = [];

    // Interviewer sees only assessments created by themselves
    if (req.user.role === "interviewer") {
      assessments = await Assessment.find({
        createdBy: req.user._id,
      })
        .populate("createdBy", "name email role")
        .sort({ createdAt: -1 });
    }

    // Student sees only assessments created by interviewers
    else if (req.user.role === "student") {
      const allAssessments = await Assessment.find({
        createdBy: { $exists: true, $ne: null },
      })
        .populate("createdBy", "name email role")
        .sort({ createdAt: -1 });

      assessments = allAssessments.filter(
        (assessment) =>
          assessment.createdBy &&
          assessment.createdBy.role === "interviewer"
      );
    }

    else {
      return res.status(403).json({
        message: "Access denied",
      });
    }

    res.status(200).json({
      assessments,
    });

  } catch (error) {
    res.status(500).json({
      message: error.message,
    });
  }
};
