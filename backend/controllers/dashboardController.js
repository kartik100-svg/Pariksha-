import Assessment from "../models/Assessment.js";
import Interview from "../models/Interview.js";
import Submission from "../models/Submission.js";
import User from "../models/user.js";
import Question from "../models/Question.js";

export const getDashboard = async (req, res) => {
  try {
    const userId = req.user._id;

    // Count the same assessments that the student list shows
    const staffIds = await User.find({
      role: { $in: ["admin", "interviewer"] },
    }).distinct("_id");

    const assessments = await Assessment.countDocuments({
      createdBy: { $in: staffIds },
    });

    const interviews = await Interview.countDocuments({ studentId: userId });

    const submissions = await Submission.find({
      studentId: userId,
    }).populate("assessmentId");

    const completed = submissions.length;

    let performance = 0;

    if (submissions.length > 0) {
      const totalScore = submissions.reduce((sum, item) => sum + item.score, 0);
      const totalMarks = submissions.reduce(
        (sum, item) => sum + (item.assessmentId?.totalMarks || 0),
        0
      );

      performance =
        totalMarks > 0 ? Math.round((totalScore / totalMarks) * 100) : 0;
    }

    res.status(200).json({
      message: "Dashboard Data",
      user: req.user,
      stats: {
        assessments,
        interviews,
        performance: `${performance}%`,
        completed,
      },
      recentAssessments: submissions.map((item) => ({
        title: item.assessmentId?.title || "Deleted assessment",
        score: item.score,
        status: "Completed",
      })),
      upcomingInterviews: await Interview.find({
        studentId: userId,
        status: "scheduled",
      }),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getStudents = async (req, res) => {
  try {
    if (!["admin", "interviewer"].includes(req.user.role)) {
      return res.status(403).json({ message: "Access denied" });
    }

    // only these fields are sent, never passwords
    // only students this teacher has an interview with (not cancelled)
    const studentIds = await Interview.distinct("studentId", {
      interviewerId: req.user._id,
      status: { $ne: "cancelled" },
    });

    const users = await User.find({ _id: { $in: studentIds }, role: "student" })
      .select("name email phone skills")
      .sort({ name: 1 })
      .lean();

    // count only attempts on this teacher's own tests
    const myTests = await Assessment.find({ createdBy: req.user._id }).distinct("_id");

    const counts = await Submission.aggregate([
      { $match: { assessmentId: { $in: myTests }, studentId: { $in: studentIds } } },
      { $group: { _id: "$studentId", tests: { $sum: 1 } } },
    ]);
    const testsById = new Map(counts.map((c) => [String(c._id), c.tests]));

    res.status(200).json({
      students: users.map((u) => ({ ...u, tests: testsById.get(String(u._id)) || 0 })),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

export const getTeacherResults = async (req, res) => {
  try {
    if (!["admin", "interviewer"].includes(req.user.role)) {
      return res.status(403).json({ message: "Access denied" });
    }

    // only attempts on tests this teacher created
    const myTests = await Assessment.find({ createdBy: req.user._id }).distinct("_id");

    const submissions = await Submission.find({ assessmentId: { $in: myTests } })
      .populate("studentId", "name email")
      .populate("assessmentId", "title")
      .sort({ _id: -1 });

    const marks = await Question.aggregate([
      { $match: { assessmentId: { $in: myTests }, type: "mcq" } },
      { $group: { _id: "$assessmentId", total: { $sum: "$marks" } } },
    ]);
    const totals = new Map(marks.map((m) => [String(m._id), m.total]));

    res.status(200).json({
      results: submissions.map((s) => ({
        id: s._id,
        student: s.studentId?.name || "Deleted account",
        email: s.studentId?.email || "",
        test: s.assessmentId?.title || "Deleted test",
        score: s.score,
        total: totals.get(String(s.assessmentId?._id)) || 0,
        date: s._id.getTimestamp(),
      })),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};