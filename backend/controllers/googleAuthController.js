import crypto from "crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import User from "../models/user.js";

const client = new OAuth2Client();

// the Client ID is public, so the login page can ask for it
export const getGoogleConfig = (req, res) => {
  res.json({ clientId: process.env.GOOGLE_CLIENT_ID || "" });
};

export const googleLogin = async (req, res) => {
  if (!process.env.GOOGLE_CLIENT_ID) {
    return res.status(503).json({ message: "Google sign-in is not set up" });
  }

  let profile;
  try {
    // checks Google's signature, expiry and that the token was made for this app
    const ticket = await client.verifyIdToken({
      idToken: req.body.credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    profile = ticket.getPayload();
  } catch {
    return res.status(401).json({ message: "Google sign-in failed. Please try again." });
  }

  if (!profile.email_verified) {
    return res.status(401).json({ message: "Your Google email is not verified" });
  }

  try {
    const email = profile.email.toLowerCase();
    let user = await User.findOne({ email });

    // new Google users are always students; existing accounts keep their role
    if (!user) {
      user = await User.create({
        name: profile.name || email.split("@")[0],
        email,
        password: await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 10),
        role: "student",
      });
    }

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "7d" });

    res.status(200).json({
      token,
      user: { id: user._id, name: user.name, email: user.email, role: user.role },
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};