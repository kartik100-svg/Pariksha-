import mongoose from "mongoose";

const proctorLogSchema = new mongoose.Schema(
  {
    studentId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    assessmentId: { type: mongoose.Schema.Types.ObjectId, ref: "Assessment", required: true },
    event: { type: String, required: true, maxlength: 100 },
    snapshot: { type: String, default: "" },
  },
  { timestamps: true }
);

proctorLogSchema.index({ assessmentId: 1, studentId: 1 });

export default mongoose.model("ProctorLog", proctorLogSchema);