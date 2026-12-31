import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import Assessment from "../models/Assessment.js";
import ProctorLog from "../models/ProctorLog.js";
import Submission from "../models/Submission.js";

const router = express.Router();
const STAFF_ROLES = ["admin", "interviewer"];

// student: save one warning
router.post("/", protect, async (req, res) => {
  try {
    const { assessmentId, event, snapshot = "" } = req.body;
    if (req.user.role !== "student" || !(await Assessment.exists({ _id: assessmentId }))) {
      return res.status(403).json({ message: "Not allowed" });
    }

    const who = { studentId: req.user._id, assessmentId };
    if ((await ProctorLog.countDocuments(who)) < 200) {
      const safe = snapshot.startsWith("data:image/jpeg;base64,") && snapshot.length < 60000;
      await ProctorLog.create({ ...who, event, snapshot: safe ? snapshot : "" });
    }
    res.status(201).json({ ok: true });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// interviewer: scores and warnings for one of their own tests
router.get("/:assessmentId", protect, async (req, res) => {
  try {
    const { assessmentId } = req.params;
    const test =
      STAFF_ROLES.includes(req.user.role) &&
      (await Assessment.findOne({ _id: assessmentId, createdBy: req.user._id }));
    if (!test) return res.status(403).json({ message: "Not allowed" });

    const [submissions, logs] = await Promise.all([
      Submission.find({ assessmentId }).populate("studentId", "name email"),
      ProctorLog.find({ assessmentId }).sort({ createdAt: 1 }).populate("studentId", "name email"),
    ]);

    const rows = {};
    const rowFor = (user) =>
      (rows[user._id] ||= { id: user._id, name: user.name, email: user.email, score: null, events: [] });

    submissions.forEach((s) => s.studentId && (rowFor(s.studentId).score = s.score));
    logs.forEach(
      (l) => l.studentId && rowFor(l.studentId).events.push({ event: l.event, at: l.createdAt, snapshot: l.snapshot })
    );

    res.json({
      title: test.title,
      students: Object.values(rows).sort((a, b) => b.events.length - a.events.length),
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;