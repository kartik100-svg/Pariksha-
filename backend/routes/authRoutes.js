import express from "express";

import {
  registerUser,
  loginUser,
  getMe,
  updateProfile,
} from "../controllers/authController.js";
import { getGoogleConfig, googleLogin } from "../controllers/googleAuthController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/register", registerUser);
router.post("/login", loginUser);

router.get("/google-config", getGoogleConfig);
router.post("/google", googleLogin);

router.get("/me", protect, getMe);
router.put("/profile", protect, updateProfile);

export default router;