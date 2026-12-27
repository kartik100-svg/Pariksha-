import express from "express";
import { getDashboard, getStudents, getTeacherResults } from "../controllers/dashboardController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.get("/", protect, getDashboard);
router.get("/students", protect, getStudents);
router.get("/results", protect, getTeacherResults);

export default router;