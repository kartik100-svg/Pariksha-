import { useCallback, useEffect, useRef, useState } from "react";
import "./VideoCall.css";

function VideoCall({ roomId, role, socketRef }) {
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);

  const peerRef = useRef(null);
  const localStreamRef = useRef(null);
  const pendingCandidatesRef = useRef([]);
  const pendingOfferRef = useRef(null);
  const offerProcessingRef = useRef(false);

  const [cameraOn, setCameraOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [callStatus, setCallStatus] = useState("Initializing camera...");
  const [inCall, setInCall] = useState(false);
  const [mediaReady, setMediaReady] = useState(false);

  // UI only: which video is shown large (false = remote large, true = local large)
  const [swapped, setSwapped] = useState(false);

  // Clean up WebRTC peer connection
  const cleanupPeer = useCallback(() => {
    if (peerRef.current) {
      peerRef.current.ontrack = null;
      peerRef.current.onicecandidate = null;
      peerRef.current.onconnectionstatechange = null;
      peerRef.current.close();
      peerRef.current = null;
    }

    pendingCandidatesRef.current = [];
    pendingOfferRef.current = null;
    offerProcessingRef.current = false;

    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null;
    }

    setInCall(false);
  }, []);

  // End call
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

  // Create WebRTC peer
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
        {
          urls: "stun:stun.cloudflare.com:3478",
        },
        {
          urls: "stun:stun.l.google.com:19302",
        },
      ],
    });

    peer.oniceconnectionstatechange = () => {
      console.log("ICE connection state:", peer.iceConnectionState);
    };

    peer.onicegatheringstatechange = () => {
      console.log("ICE gathering state:", peer.iceGatheringState);
    };

    peer.onicecandidateerror = (event) => {
      console.error("ICE CANDIDATE ERROR:", {
        url: event.url,
        errorCode: event.errorCode,
        errorText: event.errorText,
        address: event.address,
        port: event.port,
      });
    };
    stream.getTracks().forEach((track) => {
      peer.addTrack(track, stream);
    });

    // Receive remote media
    peer.ontrack = (event) => {
      const remoteStream =
        event.streams?.[0] || new MediaStream([event.track]);

      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = remoteStream;

        remoteVideoRef.current.play().catch((error) => {
          if (error.name !== "AbortError") {
            console.error("Remote video playback error:", error);
          }
        });
      }

      setCallStatus("Connected");
      setInCall(true);
    };

    // Send ICE candidates
    // Send ICE candidates
peer.onicecandidate = (event) => {
  if (event.candidate) {
    console.log("ICE candidate:", {
      type: event.candidate.type,
      protocol: event.candidate.protocol,
      address: event.candidate.address,
      candidate: event.candidate.candidate,
    });

    socketRef.current?.emit("webrtc-ice-candidate", {
      roomId,
      candidate: event.candidate,
    });
  } else {
    console.log("ICE candidate gathering completed");
  }
};

    // Monitor connection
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

  // Student creates and sends offer
  const sendOffer = useCallback(async () => {
    if (role !== "student") return;

    if (!localStreamRef.current) {
      console.error("Cannot send offer: camera stream not ready");
      return;
    }

    if (peerRef.current) {
      if (peerRef.current.signalingState !== "stable") {
        return;
      }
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

  // Interviewer handles incoming offer
  const handleOffer = useCallback(
    async ({ offer }) => {
      if (role !== "interviewer") return;

      // Queue offer if camera is not ready
      if (!localStreamRef.current) {
        console.log("Camera not ready. Queuing incoming offer.");

        pendingOfferRef.current = offer;
        setCallStatus("Preparing camera...");

        return;
      }

      // Prevent duplicate offer processing
      if (offerProcessingRef.current) {
        console.log("Offer is already being processed.");
        return;
      }

      offerProcessingRef.current = true;

      try {
        const peer = createPeer();

        if (peer.signalingState !== "stable") {
          console.log("Ignoring offer: peer is not in stable state.");
          return;
        }

        await peer.setRemoteDescription(
          new RTCSessionDescription(offer)
        );

        const answer = await peer.createAnswer();

        await peer.setLocalDescription(answer);

        socketRef.current?.emit("webrtc-answer", {
          roomId,
          answer: peer.localDescription,
        });

        // Process ICE candidates received before remote description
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
      } finally {
        offerProcessingRef.current = false;
      }
    },
    [createPeer, role, roomId, socketRef]
  );

  // Student handles answer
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

  // Handle incoming ICE candidates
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

  // Camera toggle
  const toggleCamera = () => {
    const track = localStreamRef.current?.getVideoTracks()[0];

    if (!track) return;

    track.enabled = !track.enabled;
    setCameraOn(track.enabled);
  };

  // Microphone toggle
  const toggleMic = () => {
    const track = localStreamRef.current?.getAudioTracks()[0];

    if (!track) return;

    track.enabled = !track.enabled;
    setMicOn(track.enabled);
  };

  // Initialize camera and Socket.IO listeners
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
            if (error.name !== "AbortError") {
              console.error("Local video playback error:", error);
            }
          });
        }

        if (!mounted) return;

        setCameraOn(true);
        setMicOn(true);
        setMediaReady(true);
        setCallStatus("Waiting for other participant...");

        console.log(`${role} camera ready`);

        // Notify backend that camera and microphone are ready
        socket.emit("video-ready", {
          roomId,
          role,
        });

        // Process queued offer after camera initialization
        if (role === "interviewer" && pendingOfferRef.current) {
          const queuedOffer = pendingOfferRef.current;

          pendingOfferRef.current = null;

          console.log("Processing queued WebRTC offer.");

          await handleOffer({ offer: queuedOffer });
        }
      } catch (error) {
        console.error("Camera access error:", error);

        if (mounted) {
          setCallStatus(
            "Camera or microphone permission denied"
          );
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

      {/* Video area (click the small tile to swap it with the large one) */}
      <div className={`call-stage ${swapped ? "swapped" : ""}`}>

        {/* Remote participant */}
        <div
          className="remote-video-container"
          onClick={() => {
            if (swapped) setSwapped(false);
          }}
          title={swapped ? "Click to swap videos" : undefined}
        >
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

        {/* Local participant */}
        <div
          className="local-video-container"
          role="button"
          tabIndex={0}
          title={swapped ? undefined : "Click to swap videos"}
          onClick={() => {
            if (!swapped) setSwapped(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setSwapped((s) => !s);
            }
          }}
        >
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

          <span>
            {roomId ? `Room: ${roomId.slice(-8)}` : ""}
          </span>
        </div>
      </div>
    </div>
  );
}

export default VideoCall;