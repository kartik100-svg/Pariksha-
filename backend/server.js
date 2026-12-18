
import express from "express";
import dotenv from "dotenv";
import cors from "cors";
import cookieParser from "cookie-parser";
import http from "http";
import { Server } from "socket.io";

import connectDB from "./config/db.js";
import authRoutes from "./routes/authRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import assessmentRoutes from "./routes/assessmentRoutes.js";
import questionRoutes from "./routes/questionRoutes.js";
import submissionRoutes from "./routes/submissionRoutes.js";
import interviewRoutes from "./routes/interviewRoutes.js";
import codeRoutes from "./routes/codeRoutes.js";

dotenv.config();

connectDB();

const app = express();

const CLIENT_URL = process.env.CLIENT_URL || "http://localhost";

app.use(
  cors({
    origin: CLIENT_URL.split(","),
    credentials: true,
  })
);

app.use(express.json());
app.use(cookieParser());

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/assessments", assessmentRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/questions", questionRoutes);
app.use("/api/submissions", submissionRoutes);
app.use("/api/interviews", interviewRoutes);
app.use("/api/code", codeRoutes);

app.get("/", (req, res) => {
  res.send("PARIKSHA Backend Running");
});

// HTTP Server
const server = http.createServer(app);

// Socket.IO
const io = new Server(server, {
  cors: {
    origin: CLIENT_URL.split(","),
    credentials: true,
  },
});

// Track connected participants
const roomUsers = {};

// Track video readiness
const roomVideoReady = {};

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  // Join interview room
  socket.on("join-interview-room", ({ roomId, userRole }) => {
    if (!roomId || !["student", "interviewer"].includes(userRole)) {
      return;
    }

    socket.join(roomId);

    socket.roomId = roomId;
    socket.userRole = userRole;

    if (!roomUsers[roomId]) {
      roomUsers[roomId] = {
        student: false,
        interviewer: false,
      };
    }

    if (!roomVideoReady[roomId]) {
      roomVideoReady[roomId] = {
        student: false,
        interviewer: false,
      };
    }

    roomUsers[roomId][userRole] = true;
    roomVideoReady[roomId][userRole] = false;

    console.log(`${userRole} joined interview room: ${roomId}`);

    io.to(roomId).emit("presence-update", roomUsers[roomId]);
  });

  // Video readiness handshake
  socket.on("video-ready", ({ roomId, role }) => {
    if (socket.roomId !== roomId || socket.userRole !== role) {
      return;
    }

    if (!roomVideoReady[roomId]) {
      roomVideoReady[roomId] = {
        student: false,
        interviewer: false,
      };
    }

    roomVideoReady[roomId][role] = true;

    console.log(`${role} video ready in room: ${roomId}`);

    const readiness = roomVideoReady[roomId];

    if (readiness.student && readiness.interviewer) {
      console.log(`Both participants ready: ${roomId}`);

      io.to(roomId).emit("both-video-ready");
    }
  });

  // Existing call-ready event
  socket.on("ready-for-call", ({ roomId, role }) => {
    if (socket.roomId !== roomId || socket.userRole !== role) {
      return;
    }

    socket.to(roomId).emit("start-call", { role });
  });

  // WebRTC offer
  socket.on("webrtc-offer", ({ roomId, offer }) => {
    if (socket.roomId !== roomId) return;

    socket.to(roomId).emit("webrtc-offer", { offer });
  });

  // WebRTC answer
  socket.on("webrtc-answer", ({ roomId, answer }) => {
    if (socket.roomId !== roomId) return;

    socket.to(roomId).emit("webrtc-answer", { answer });
  });

  // WebRTC ICE candidates
  socket.on("webrtc-ice-candidate", ({ roomId, candidate }) => {
    if (socket.roomId !== roomId) return;

    socket.to(roomId).emit("webrtc-ice-candidate", {
      candidate,
    });
  });

  // End video call
  socket.on("call-ended", ({ roomId }) => {
    if (socket.roomId !== roomId) return;

    console.log(`Call ended in room: ${roomId}`);

    if (roomVideoReady[roomId]) {
      roomVideoReady[roomId] = {
        student: false,
        interviewer: false,
      };
    }

    socket.to(roomId).emit("call-ended");
  });

  // Live code synchronization
  socket.on("code-change", ({ roomId, code }) => {
    if (socket.roomId !== roomId) return;

    socket.to(roomId).emit("code-updated", code);
  });

  // Interview chat
  socket.on("send-message", ({ roomId, message, sender }) => {
    if (socket.roomId !== roomId) return;

    io.to(roomId).emit("receive-message", {
      message,
      sender,
      time: new Date(),
    });
  });

  // Participant disconnect
  socket.on("disconnect", () => {
    const { roomId, userRole } = socket;

    if (roomId && userRole && roomUsers[roomId]) {
      roomUsers[roomId][userRole] = false;

      if (roomVideoReady[roomId]) {
        roomVideoReady[roomId][userRole] = false;
      }

      socket.to(roomId).emit("call-ended");

      io.to(roomId).emit(
        "presence-update",
        roomUsers[roomId]
      );

      console.log(`${userRole} disconnected from room: ${roomId}`);
    }

    console.log("User disconnected:", socket.id);
  });
});

// Start server
const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
