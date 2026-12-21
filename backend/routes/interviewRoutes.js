
import express from "express";
import { protect } from "../middleware/authMiddleware.js";

import {
  createInterview,
  getMyInterviews,
  getAdminInterviews,
} from "../controllers/interviewController.js";

const router = express.Router();

router.post("/", protect, createInterview);

// Interviews scheduled by the logged-in interviewer
router.get("/", protect, getAdminInterviews);

// Interviews assigned to the logged-in student
router.get("/my", protect, getMyInterviews);

// Admin interview list
router.get("/admin", protect, getAdminInterviews);

export default router;
