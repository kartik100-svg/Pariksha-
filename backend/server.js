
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
import proctorRoutes from "./routes/proctorRoutes.js";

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
app.use("/api/proctor", proctorRoutes);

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

// Track active socket for each participant
const roomSockets = {};

// Track pending disconnect timers
const disconnectTimers = new Map();

const DISCONNECT_GRACE_PERIOD = 5000;

function getTimerKey(roomId, role) {
  return `${roomId}:${role}`;
}

function initializeRoom(roomId) {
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

  if (!roomSockets[roomId]) {
    roomSockets[roomId] = {
      student: null,
      interviewer: null,
    };
  }
}

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  // Join interview room
  socket.on("join-interview-room", ({ roomId, userRole } = {}) => {
    if (!roomId || !["student", "interviewer"].includes(userRole)) {
      console.log("Invalid room join request:", { roomId, userRole });
      return;
    }

    initializeRoom(roomId);

    const timerKey = getTimerKey(roomId, userRole);

    // Check whether this is a reconnection
    const isReconnecting = disconnectTimers.has(timerKey);

    // Check whether this socket already joined
    const isSameSocket =
      roomSockets[roomId][userRole] === socket.id;

    // Cancel pending disconnect
    if (isReconnecting) {
      clearTimeout(disconnectTimers.get(timerKey));
      disconnectTimers.delete(timerKey);

      console.log(
        `${userRole} reconnected within grace period: ${roomId}`
      );
    }

    socket.join(roomId);

    socket.roomId = roomId;
    socket.userRole = userRole;

    roomSockets[roomId][userRole] = socket.id;
    roomUsers[roomId][userRole] = true;

    // Reset readiness only for a genuinely new connection
    if (!isReconnecting && !isSameSocket) {
      roomVideoReady[roomId][userRole] = false;
    }

    console.log(`${userRole} joined interview room: ${roomId}`);

    io.to(roomId).emit("presence-update", roomUsers[roomId]);
  });

  // Video readiness handshake
  socket.on("video-ready", ({ roomId, role } = {}) => {
    if (
      socket.roomId !== roomId ||
      socket.userRole !== role ||
      roomSockets[roomId]?.[role] !== socket.id
    ) {
      console.log("VIDEO READY REJECTED:", {
        socketRoom: socket.roomId,
        eventRoom: roomId,
        socketRole: socket.userRole,
        eventRole: role,
      });
      return;
    }

    roomVideoReady[roomId][role] = true;

    console.log(`${role} video ready in room: ${roomId}`);

    const readiness = roomVideoReady[roomId];

    console.log("VIDEO READINESS:", readiness);

    if (readiness.student && readiness.interviewer) {
      console.log(`Both participants ready: ${roomId}`);
      io.to(roomId).emit("both-video-ready");
    }
  });

  // Existing call-ready event
  socket.on("ready-for-call", ({ roomId, role } = {}) => {
    if (
      socket.roomId !== roomId ||
      socket.userRole !== role
    ) {
      return;
    }

    socket.to(roomId).emit("start-call", { role });
  });

  // WebRTC offer
  socket.on("webrtc-offer", ({ roomId, offer } = {}) => {
    if (
      socket.roomId !== roomId ||
      roomSockets[roomId]?.[socket.userRole] !== socket.id
    ) {
      return;
    }

    console.log("OFFER RECEIVED:", socket.userRole, roomId);

    socket.to(roomId).emit("webrtc-offer", { offer });

    console.log("OFFER FORWARDED TO OTHER PARTICIPANT");
  });

  // WebRTC answer
  socket.on("webrtc-answer", ({ roomId, answer } = {}) => {
    if (
      socket.roomId !== roomId ||
      roomSockets[roomId]?.[socket.userRole] !== socket.id
    ) {
      return;
    }

    console.log("ANSWER RECEIVED:", socket.userRole, roomId);

    socket.to(roomId).emit("webrtc-answer", { answer });

    console.log("ANSWER FORWARDED TO OTHER PARTICIPANT");
  });

  // WebRTC ICE candidates
  socket.on("webrtc-ice-candidate", ({ roomId, candidate } = {}) => {
    if (
      socket.roomId !== roomId ||
      roomSockets[roomId]?.[socket.userRole] !== socket.id
    ) {
      return;
    }

    const candidateType =
      candidate?.type ||
      candidate?.candidate?.match(/\btyp\s+(\w+)/)?.[1] ||
      "unknown";

    console.log("ICE RECEIVED:", {
      role: socket.userRole,
      roomId,
      type: candidateType,
      protocol: candidate?.protocol,
    });

    socket.to(roomId).emit("webrtc-ice-candidate", {
      candidate,
    });

    console.log("ICE FORWARDED TO OTHER PARTICIPANT");
  });

  // End video call explicitly
  socket.on("call-ended", ({ roomId } = {}) => {
    if (
      socket.roomId !== roomId ||
      roomSockets[roomId]?.[socket.userRole] !== socket.id
    ) {
      return;
    }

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
  socket.on("code-change", ({ roomId, code } = {}) => {
    if (socket.roomId !== roomId) return;

    socket.to(roomId).emit("code-updated", code);
  });

  // Interview chat
  socket.on("send-message", ({ roomId, message, sender } = {}) => {
    if (socket.roomId !== roomId) return;

    io.to(roomId).emit("receive-message", {
      message,
      sender,
      time: new Date(),
    });
  });

  // Participant disconnect
  socket.on("disconnect", (reason) => {
    const { roomId, userRole } = socket;

    console.log("Socket disconnected:", {
      socketId: socket.id,
      reason,
      roomId,
      userRole,
    });

    if (!roomId || !userRole || !roomUsers[roomId]) {
      return;
    }

    // Ignore an old socket disconnecting after a newer socket joined
    if (roomSockets[roomId][userRole] !== socket.id) {
      console.log("Ignoring stale socket disconnect:", socket.id);
      return;
    }

    const timerKey = getTimerKey(roomId, userRole);

    // Wait for possible automatic reconnection
    const timer = setTimeout(() => {
      // Confirm this socket is still the active participant
      if (roomSockets[roomId]?.[userRole] !== socket.id) {
        return;
      }

      disconnectTimers.delete(timerKey);

      roomSockets[roomId][userRole] = null;
      roomUsers[roomId][userRole] = false;
      roomVideoReady[roomId][userRole] = false;

      console.log(
        `${userRole} permanently disconnected from room: ${roomId}`
      );

      // End the other participant's call only after grace period
      socket.to(roomId).emit("call-ended");

      io.to(roomId).emit(
        "presence-update",
        roomUsers[roomId]
      );
    }, DISCONNECT_GRACE_PERIOD);

    disconnectTimers.set(timerKey, timer);
  });
});

// Start server
const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
