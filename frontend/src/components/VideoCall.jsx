
import { useCallback, useEffect, useRef, useState } from "react";
import "./VideoCall.css";

function VideoCall({ roomId, role, socketRef }) {
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);

  const peerRef = useRef(null);
  const localStreamRef = useRef(null);
  const pendingCandidatesRef = useRef([]);

  const [cameraOn, setCameraOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [callStatus, setCallStatus] = useState("Initializing camera...");
  const [inCall, setInCall] = useState(false);
  const [mediaReady, setMediaReady] = useState(false);

  const cleanupPeer = useCallback(() => {
    if (peerRef.current) {
      peerRef.current.ontrack = null;
      peerRef.current.onicecandidate = null;
      peerRef.current.onconnectionstatechange = null;
      peerRef.current.close();
      peerRef.current = null;
    }

    pendingCandidatesRef.current = [];

    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }

    setInCall(false);
  }, []);

  const endCall = useCallback(
    (notify = true) => {
      if (notify) {
        socketRef.current?.emit("call-ended", { roomId });
      }

      cleanupPeer();

      localStreamRef.current?.getTracks().forEach((track) => {
        track.stop();
      });

      localStreamRef.current = null;

      if (localVideoRef.current) {
        localVideoRef.current.srcObject = null;
      }

      setCameraOn(false);
      setMicOn(false);
      setMediaReady(false);
      setCallStatus("Call ended");
    },
    [cleanupPeer, roomId, socketRef]
  );

  const createPeer = useCallback(() => {
    if (peerRef.current) {
      return peerRef.current;
    }

    const stream = localStreamRef.current;

    if (!stream || stream.getTracks().length === 0) {
      throw new Error("Local camera stream is not ready");
    }

    const peer = new RTCPeerConnection({
      iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
      ],
    });

    stream.getTracks().forEach((track) => {
      peer.addTrack(track, stream);
    });

    peer.ontrack = (event) => {
      const remoteStream =
        event.streams?.[0] || new MediaStream([event.track]);

      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = remoteStream;

        remoteVideoRef.current.play().catch((error) => {
          console.error("Remote video playback error:", error);
        });
      }

      setCallStatus("Connected");
      setInCall(true);
    };

    peer.onicecandidate = (event) => {
      if (event.candidate) {
        socketRef.current?.emit("webrtc-ice-candidate", {
          roomId,
          candidate: event.candidate,
        });
      }
    };

    peer.onconnectionstatechange = () => {
      console.log("WebRTC connection:", peer.connectionState);

      switch (peer.connectionState) {
        case "connected":
          setCallStatus("Connected");
          setInCall(true);
          break;

        case "connecting":
          setCallStatus("Connecting...");
          break;

        case "disconnected":
          setCallStatus("Connection interrupted");
          break;

        case "failed":
          setCallStatus("Connection failed - check network");
          setInCall(false);
          break;

        case "closed":
          setCallStatus("Call ended");
          setInCall(false);
          break;

        default:
          break;
      }
    };

    peerRef.current = peer;
    return peer;
  }, [roomId, socketRef]);

  const sendOffer = useCallback(async () => {
    if (role !== "student") return;

    if (!localStreamRef.current) {
      console.error("Cannot send offer: camera stream not ready");
      return;
    }

    if (peerRef.current) {
      if (peerRef.current.signalingState !== "stable") return;
    }

    try {
      const peer = createPeer();
      const offer = await peer.createOffer();

      await peer.setLocalDescription(offer);

      socketRef.current?.emit("webrtc-offer", {
        roomId,
        offer: peer.localDescription,
      });

      setCallStatus("Calling interviewer...");
    } catch (error) {
      console.error("Offer error:", error);
      setCallStatus("Could not start call");
    }
  }, [createPeer, role, roomId, socketRef]);

  const handleOffer = useCallback(
    async ({ offer }) => {
      if (role !== "interviewer") return;

      try {
        const peer = createPeer();

        await peer.setRemoteDescription(
          new RTCSessionDescription(offer)
        );

        const answer = await peer.createAnswer();
        await peer.setLocalDescription(answer);

        socketRef.current?.emit("webrtc-answer", {
          roomId,
          answer: peer.localDescription,
        });

        for (const candidate of pendingCandidatesRef.current) {
          await peer.addIceCandidate(
            new RTCIceCandidate(candidate)
          );
        }

        pendingCandidatesRef.current = [];
        setCallStatus("Connecting...");
      } catch (error) {
        console.error("Offer handling error:", error);
        setCallStatus("Could not answer call");
      }
    },
    [createPeer, role, roomId, socketRef]
  );

  const handleAnswer = useCallback(
    async ({ answer }) => {
      if (role !== "student") return;

      try {
        const peer = peerRef.current;
        if (!peer) return;

        await peer.setRemoteDescription(
          new RTCSessionDescription(answer)
        );

        for (const candidate of pendingCandidatesRef.current) {
          await peer.addIceCandidate(
            new RTCIceCandidate(candidate)
          );
        }

        pendingCandidatesRef.current = [];
      } catch (error) {
        console.error("Answer handling error:", error);
      }
    },
    [role]
  );

  const handleCandidate = useCallback(async ({ candidate }) => {
    try {
      const peer = peerRef.current;

      if (!peer || !peer.remoteDescription) {
        pendingCandidatesRef.current.push(candidate);
        return;
      }

      await peer.addIceCandidate(
        new RTCIceCandidate(candidate)
      );
    } catch (error) {
      console.error("ICE candidate error:", error);
    }
  }, []);

  const toggleCamera = () => {
    const track = localStreamRef.current?.getVideoTracks()[0];
    if (!track) return;

    track.enabled = !track.enabled;
    setCameraOn(track.enabled);
  };

  const toggleMic = () => {
    const track = localStreamRef.current?.getAudioTracks()[0];
    if (!track) return;

    track.enabled = !track.enabled;
    setMicOn(track.enabled);
  };

  useEffect(() => {
    const socket = socketRef.current;
    if (!socket) return;

    let mounted = true;

    const startCamera = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error("Camera requires HTTPS or localhost");
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: true,
          audio: true,
        });

        if (!mounted) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }

        localStreamRef.current = stream;

        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;

          await localVideoRef.current.play().catch((error) => {
            console.error("Local video playback error:", error);
          });
        }

        if (!mounted) return;

        setCameraOn(true);
        setMicOn(true);
        setMediaReady(true);
        setCallStatus("Waiting for other participant...");

        console.log(`${role} camera ready`);

        socket.emit("video-ready", {
          roomId,
          role,
        });
      } catch (error) {
        console.error("Camera access error:", error);

        if (mounted) {
          setCallStatus("Camera or microphone permission denied");
        }
      }
    };

    const handleBothReady = () => {
      console.log("Both participants are video ready");

      if (role === "student" && localStreamRef.current) {
        sendOffer();
      }
    };

    const handleCallEnded = () => {
      console.log("Remote participant ended the call");
      endCall(false);
    };

    socket.on("both-video-ready", handleBothReady);
    socket.on("webrtc-offer", handleOffer);
    socket.on("webrtc-answer", handleAnswer);
    socket.on("webrtc-ice-candidate", handleCandidate);
    socket.on("call-ended", handleCallEnded);

    startCamera();

    return () => {
      mounted = false;

      socket.off("both-video-ready", handleBothReady);
      socket.off("webrtc-offer", handleOffer);
      socket.off("webrtc-answer", handleAnswer);
      socket.off("webrtc-ice-candidate", handleCandidate);
      socket.off("call-ended", handleCallEnded);

      cleanupPeer();

      localStreamRef.current?.getTracks().forEach((track) => {
        track.stop();
      });

      localStreamRef.current = null;
    };
  }, [
    roomId,
    role,
    socketRef,
    sendOffer,
    handleOffer,
    handleAnswer,
    handleCandidate,
    endCall,
    cleanupPeer,
  ]);

  const participantName =
    role === "student" ? "Student" : "Interviewer";

  const remoteName =
    role === "student" ? "Interviewer" : "Student";

  return (
    <div className="pariksha-call">

      {/* Header */}
      <div className="pariksha-call-header">
        <div className="call-brand">
          <div className="call-brand-icon">P</div>
          <div>
            <h2>Pariksha</h2>
            <span>Live Interview Room</span>
          </div>
        </div>

        <div className={`call-status ${inCall ? "connected" : ""}`}>
          <span className="status-indicator" />
          {callStatus}
        </div>
      </div>

      {/* Video area */}
      <div className="call-stage">

        {/* Remote participant */}
        <div className="remote-video-container">
          <video
            ref={remoteVideoRef}
            autoPlay
            playsInline
            className="remote-video"
          />

          {!inCall && (
            <div className="remote-video-placeholder">
              <div className="participant-avatar">
                {remoteName.charAt(0)}
              </div>
              <h3>{remoteName}</h3>
              <p>{callStatus}</p>
            </div>
          )}

          <div className="participant-label remote-label">
            <span className="participant-dot" />
            {remoteName}
          </div>

          <div className="remote-live-label">
            {inCall ? "LIVE" : "WAITING"}
          </div>
        </div>

        {/* Local participant floating video */}
        <div className="local-video-container">
          <video
            ref={localVideoRef}
            autoPlay
            muted
            playsInline
            className="local-video"
          />

          {!cameraOn && (
            <div className="camera-off-placeholder">
              <div className="small-avatar">
                {participantName.charAt(0)}
              </div>
              <span>Camera off</span>
            </div>
          )}

          <div className="participant-label local-label">
            You ({participantName})
          </div>
        </div>

      </div>

      {/* Call controls */}
      <div className="call-controls-area">

        <div className="call-control-group">

          <button
            className={`call-control ${!micOn ? "control-disabled" : ""}`}
            onClick={toggleMic}
            disabled={!mediaReady}
            title={micOn ? "Mute microphone" : "Unmute microphone"}
          >
            <span className="control-icon">
              {micOn ? "🎙" : "🔇"}
            </span>
            <span>{micOn ? "Mute" : "Unmute"}</span>
          </button>

          <button
            className={`call-control ${!cameraOn ? "control-disabled" : ""}`}
            onClick={toggleCamera}
            disabled={!mediaReady}
            title={cameraOn ? "Turn camera off" : "Turn camera on"}
          >
            <span className="control-icon">
              {cameraOn ? "📹" : "🚫"}
            </span>
            <span>{cameraOn ? "Camera" : "Camera off"}</span>
          </button>

          <button
            className="call-control end-call-control"
            onClick={() => endCall(true)}
            disabled={!mediaReady}
            title="End call"
          >
            <span className="control-icon">📞</span>
            <span>End call</span>
          </button>

        </div>

        <div className="call-footer">
          <span>🔒 Secure video interview</span>
          <span>{roomId ? `Room: ${roomId.slice(-8)}` : ""}</span>
        </div>

      </div>
    </div>
  );
}

export default VideoCall;
