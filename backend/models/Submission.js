import mongoose from "mongoose";

const submissionSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    assessmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Assessment",
      required: true,
    },
    answers: [
      {
        questionId: {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Question",
        },
        selectedAnswer: String,
      },
    ],
    score: { type: Number, default: 0 },
  },
  { timestamps: true }
);

// one submission per student per test
submissionSchema.index({ studentId: 1, assessmentId: 1 }, { unique: true });

const Submission = mongoose.model("Submission", submissionSchema);

export default Submission;