import express from "express";
import {
  startAssessment,
  getMyAttempt,
  saveProgress,
  submitAssessment,
  getMyResults,
} from "../controllers/submissionController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/start/:assessmentId", protect, startAssessment);
router.get("/my-results", protect, getMyResults);
router.get("/:assessmentId/attempt", protect, getMyAttempt);
router.patch("/:assessmentId/progress", protect, saveProgress);
router.post("/", protect, submitAssessment);

export default router;