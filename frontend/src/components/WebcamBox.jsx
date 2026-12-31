import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useParams } from "react-router-dom";
import API from "../services/api";
import "@tensorflow/tfjs";
import * as cocoSsd from "@tensorflow-models/coco-ssd";
import "./WebcamBox.css";

function WebcamBox({ onReady, started, onContinue, onClose }) {
  const { id: assessmentId } = useParams();
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const modelRef = useRef(null);
  const timerRef = useRef(null);
  const runRef = useRef(0);
  const startedRef = useRef(started);
  const lastIssue = useRef("");

  const [devices, setDevices] = useState([]);
  const [camId, setCamId] = useState("");
  const [micId, setMicId] = useState("");
  const [checks, setChecks] = useState({ camera: false, mic: false, model: false, person: false });
  const [issue, setIssue] = useState("");
  const [warnings, setWarnings] = useState(0);
  const [error, setError] = useState("");

  const ready = Object.values(checks).every(Boolean);

  useEffect(() => { onReady?.(ready); }, [ready]);

  useEffect(() => {
    startedRef.current = started;
    document.body.classList.toggle("exam-running", started);
    return () => document.body.classList.remove("exam-running");
  }, [started]);

  const stop = () => {
    runRef.current += 1;
    clearTimeout(timerRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  };

  const saveWarning = (event, snapshot = "") => {
    API.post("/proctor", { assessmentId, event, snapshot }).catch(() => {});
  };

  const report = (text) => {
    if (startedRef.current && text && text !== lastIssue.current) {
      setWarnings((n) => n + 1);

      // small photo of the moment, for the interviewer
      let snapshot = "";
      if (videoRef.current?.videoWidth) {
        const canvas = document.createElement("canvas");
        canvas.width = 240;
        canvas.height = 180;
        canvas.getContext("2d").drawImage(videoRef.current, 0, 0, 240, 180);
        snapshot = canvas.toDataURL("image/jpeg", 0.6);
      }
      saveWarning(text, snapshot);
    }
    lastIssue.current = text;
    setIssue(text);
  };

  const open = async (cam = camId, mic = micId) => {
    stop();
    const run = runRef.current;
    setError("");
    setChecks({ camera: false, mic: false, model: false, person: false });

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: cam ? { deviceId: { exact: cam } } : true,
        audio: mic ? { deviceId: { exact: mic } } : true,
      });

      if (run !== runRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();

      stream.getTracks().forEach((track) => {
        track.onended = () => {
          const key = track.kind === "video" ? "camera" : "mic";
          setChecks((c) => ({ ...c, [key]: false }));
          report(`${key === "camera" ? "Camera" : "Microphone"} disconnected`);
        };
      });

      setDevices(await navigator.mediaDevices.enumerateDevices());
      setCamId(stream.getVideoTracks()[0].getSettings().deviceId);
      setMicId(stream.getAudioTracks()[0].getSettings().deviceId);
      setChecks((c) => ({ ...c, camera: true, mic: true }));

      modelRef.current ||= await cocoSsd.load();
      if (run !== runRef.current) return;
      setChecks((c) => ({ ...c, model: true }));

      const detect = async () => {
        try {
          const found = await modelRef.current.detect(videoRef.current);
          if (run !== runRef.current) return;

          const people = found.filter((p) => p.class === "person").length;
          const phone = found.some((p) => p.class === "cell phone");

          report(
            phone ? "Mobile phone detected"
              : people === 0 ? "No person detected"
              : people > 1 ? "More than one person detected"
              : ""
          );
          setChecks((c) => ({ ...c, person: people === 1 && !phone }));
        } catch (err) {
          console.error("Detection error:", err);
        }
        if (run === runRef.current) timerRef.current = setTimeout(detect, 700);
      };

      detect();
    } catch (err) {
      console.error(err);
      setError("Could not start. Allow camera and microphone access, then retry.");
      report("Camera or microphone unavailable");
    }
  };

  useEffect(() => {
    open();
    return stop;
  }, []);

  // during the test, also record tab switches, fullscreen exits and pastes
  useEffect(() => {
    if (!started) return;

    const onHide = () => document.hidden && saveWarning("Switched tab or window");
    const onFullscreen = () => !document.fullscreenElement && saveWarning("Left fullscreen");
    const onPaste = () => saveWarning("Pasted text into answer");

    document.addEventListener("visibilitychange", onHide);
    document.addEventListener("fullscreenchange", onFullscreen);
    document.addEventListener("paste", onPaste);

    return () => {
      document.removeEventListener("visibilitychange", onHide);
      document.removeEventListener("fullscreenchange", onFullscreen);
      document.removeEventListener("paste", onPaste);
    };
  }, [started, assessmentId]);

  const select = (kind, value, onChange) => (
    <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={kind}>
      {devices
        .filter((d) => d.kind === kind)
        .map((d) => (
          <option key={d.deviceId} value={d.deviceId}>{d.label}</option>
        ))}
    </select>
  );

  return createPortal(
    <div className={started ? "cam cam-mini" : "cam cam-modal"}>
      <div className="cam-card">
        {!started && (
          <div className="cam-head">
            <strong>Camera check</strong>
            <button onClick={onClose}>Cancel</button>
          </div>
        )}
        <div className="cam-stage">
          <video ref={videoRef} autoPlay playsInline muted />
          {!started && (
            <div className="cam-dots">
              {Object.entries(checks).map(([name, ok]) => (
                <span key={name} className={ok ? "ok" : ""}>{name}</span>
              ))}
            </div>
          )}
        </div>

        {started ? (
          <p className={issue ? "cam-note bad" : "cam-note"}>
            {issue || "Monitoring"} · Warnings: {warnings}
          </p>
        ) : (
          <>
            <p className={error || issue ? "cam-note bad" : "cam-note"}>
              {error || issue || (ready ? "All checks passed" : "Checking your setup...")}
            </p>
            <p className="cam-note">Warnings and camera snapshots are saved for your interviewer.</p>
            <div className="cam-bar">
              {select("videoinput", camId, (v) => open(v, micId))}
              {select("audioinput", micId, (v) => open(camId, v))}
              {error && <button onClick={() => open("", "")}>Retry</button>}
              <button disabled={!ready} onClick={onContinue}>Start assessment</button>
            </div>
          </>
        )}
      </div>
    </div>,
    document.body
  );
}

export default WebcamBox;