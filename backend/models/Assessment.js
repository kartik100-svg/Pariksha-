
import mongoose from "mongoose";

const assessmentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: "" },
    type: {
      type: String,
      enum: ["mcq", "coding"],
      default: "mcq",
    },
    duration: { type: Number, required: true, min: 1 },
    totalMarks: { type: Number, required: true, min: 1 },

    // NEW: Admin chooses the question limit
    questionLimit: {
      type: Number,
      required: true,
      min: 1,
    },

    allowedEmails: [
      { type: String, lowercase: true, trim: true },
    ],

    startsAt: { type: Date, required: true },
    expiresAt: { type: Date, required: true },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  { timestamps: true }
);

const Assessment = mongoose.model("Assessment", assessmentSchema);

export default Assessment;
