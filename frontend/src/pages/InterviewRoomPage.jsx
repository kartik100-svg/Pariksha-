import { useEffect, useLayoutEffect, useRef, useState } from "react";
import "./InterviewRoomPage.css";
import { useParams, useSearchParams } from "react-router-dom";
import { io } from "socket.io-client";
import Editor from "@monaco-editor/react";
import VideoCall from "../components/VideoCall";

function InterviewRoomPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const role = searchParams.get("role") || "student";

  const socketRef = useRef(null);
  const [socketReady, setSocketReady] = useState(false);

  const [studentConnected, setStudentConnected] = useState(role === "student");
  const [interviewerConnected, setInterviewerConnected] = useState(
    role === "interviewer"
  );

  const [copyCount, setCopyCount] = useState(0);
  const [pasteCount, setPasteCount] = useState(0);
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [focusLossCount, setFocusLossCount] = useState(0);

  const [language, setLanguage] = useState("javascript");
  const [output, setOutput] = useState("Run your code to see output");
  const [message, setMessage] = useState("");
  const [messages, setMessages] = useState([]);

  // UI only: which tab is open in the workspace panel
  const [activeTab, setActiveTab] = useState("code");
  const [expanded, setExpanded] = useState(false);
  const [panelsHidden, setPanelsHidden] = useState(false);
  // UI only: make the room fill the screen (and scroll it into view once)
  const shellRef = useRef(null);

  useLayoutEffect(() => {
    const el = shellRef.current;
    if (!el) return undefined;

    const fit = () => {
      if (window.innerWidth <= 1024) {
        el.style.removeProperty("height");
        return;
      }

      el.style.setProperty(
        "height",
        `${Math.max(560, window.innerHeight - 32)}px`,
        "important"
      );
    };

    fit();

    if (window.innerWidth > 1024) {
      const top = el.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: Math.max(0, top - 16) });
    }

    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  // UI only: keeps the chat scrolled to the newest message
  const chatListRef = useRef(null);

  const [code, setCode] = useState(`function reverseString(str) {
  return str.split("").reverse().join("");
}`);

  useEffect(() => {
    const socket = io();

    socketRef.current = socket;

    socket.on("connect", () => {
      setSocketReady(true);

      socket.emit("join-interview-room", {
        roomId: id,
        userRole: role,
      });
    });

    socket.on("presence-update", (presence) => {
      setStudentConnected(presence.student);
      setInterviewerConnected(presence.interviewer);
    });

    socket.on("code-updated", (newCode) => {
      setCode(newCode);
    });

    socket.on("receive-message", (data) => {
      setMessages((prev) => [...prev, data]);
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
      setSocketReady(false);
    };
  }, [id, role]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden) setTabSwitchCount((prev) => prev + 1);
    };

    const handleBlur = () => {
      setFocusLossCount((prev) => prev + 1);
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    window.addEventListener("blur", handleBlur);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      window.removeEventListener("blur", handleBlur);
    };
  }, []);

  useEffect(() => {
    const list = chatListRef.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [messages, activeTab]);

  const handleEditorMount = (editor) => {
    editor.onDidPaste(() => setPasteCount((prev) => prev + 1));

    editor.onKeyDown((e) => {
      if ((e.ctrlKey || e.metaKey) && e.code === "KeyC") {
        setCopyCount((prev) => prev + 1);
      }
    });
  };

  const handleCodeChange = (value) => {
    const newCode = value || "";
    setCode(newCode);

    if (role === "student") {
      socketRef.current?.emit("code-change", {
        roomId: id,
        code: newCode,
      });
    }
  };

  const sendMessage = () => {
    if (!message.trim()) return;

    socketRef.current?.emit("send-message", {
      roomId: id,
      message,
      sender: role,
    });

    setMessage("");
  };

  const runCode = () => {
    try {
      const fn = new Function(`
        ${code}
        return reverseString("hello");
      `);

      const result = fn();

      if (result === "olleh") {
        setOutput(`✅ Correct Answer\nOutput: ${result}`);
      } else {
        setOutput(`❌ Wrong Answer\nExpected: olleh\nYour Output: ${result}`);
      }
    } catch (error) {
      setOutput(`❌ Error: ${error.message}`);
    }
  };

  const stats = [
    { label: "Paste events", value: pasteCount },
    { label: "Copy events", value: copyCount },
    { label: "Tab switches", value: tabSwitchCount },
    { label: "Focus loss", value: focusLossCount },
  ];

  return (
    <div className="interview-page">
      <div
        ref={shellRef}
        className={`interview-shell ${panelsHidden ? "panels-hidden" : ""}`}
      >
        {/* Full-bleed video call (remote video is the background) */}
        <div className="webcam-box-area">
          {socketReady ? (
            <VideoCall roomId={id} role={role} socketRef={socketRef} />
          ) : (
            <p className="video-connecting">Connecting video...</p>
          )}
        </div>

        {/* Presence */}
        <div className="presence-box">
          <span className={studentConnected ? "online" : "offline"}>
            <i className="presence-dot" /> Student
          </span>
          <span className={interviewerConnected ? "online" : "offline"}>
            <i className="presence-dot" /> Interviewer
          </span>
          <button onClick={() => setPanelsHidden((v) => !v)}>
            {panelsHidden ? "Show panels" : "Hide panels"}
          </button>
        </div>

        {/* Left: proctoring */}
        <aside className="interview-left">
          <section className="proctor-report glass">
            <h4>Integrity monitor</h4>
            <p className="panel-sub">Live activity in this session</p>

            <div className="proctor-grid">
              {stats.map((s) => (
                <div
                  key={s.label}
                  className={`proctor-stat ${s.value > 0 ? "warn" : ""}`}
                >
                  <strong>{s.value}</strong>
                  <span>{s.label}</span>
                </div>
              ))}
            </div>
          </section>
        </aside>

        {/* Right: problem + workspace */}
        <aside className={`interview-right ${expanded ? "expanded" : ""}`}>
          <section className="problem-section glass">
            <h3>Coding problem</h3>
            <p>Write a function to reverse a string.</p>

            <div className="example-box">
              <p>
                <span>Input</span> hello
              </p>
              <p>
                <span>Output</span> olleh
              </p>
            </div>
          </section>

          <section className="workspace glass">
            <div className="workspace-tabs" role="tablist">
              <button
                role="tab"
                aria-selected={activeTab === "code"}
                className={activeTab === "code" ? "active" : ""}
                onClick={() => setActiveTab("code")}
              >
                Code {role === "interviewer" ? "(Live view)" : ""}
              </button>

              <button
                role="tab"
                aria-selected={activeTab === "chat"}
                className={activeTab === "chat" ? "active" : ""}
                onClick={() => setActiveTab("chat")}
              >
                Discussion{messages.length > 0 ? ` (${messages.length})` : ""}
              </button>

              <button
                className="expand-btn"
                onClick={() => setExpanded((v) => !v)}
                title={expanded ? "Shrink editor" : "Expand editor"}
                aria-label={expanded ? "Shrink editor" : "Expand editor"}
              >
                {expanded ? "⤡" : "⤢"}
              </button>
            </div>

            {/* Code tab */}
            <div className={`tab-pane ${activeTab === "code" ? "" : "hidden"}`}>
              <div className="editor-box">
                <div className="editor-header">
                  <span>
                    {role === "interviewer" ? "Read only" : "Your solution"}
                  </span>

                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    disabled={role === "interviewer"}
                  >
                    <option value="javascript">JavaScript</option>
                    <option value="cpp">C++</option>
                    <option value="java">Java</option>
                    <option value="python">Python</option>
                  </select>
                </div>

                <div className="editor-body">
                  <Editor
                    height="100%"
                    language={language}
                    theme="vs-dark"
                    value={code}
                    onChange={handleCodeChange}
                    onMount={handleEditorMount}
                    options={{
                      fontSize: 14,
                      minimap: { enabled: false },
                      scrollBeyondLastLine: false,
                      automaticLayout: true,
                      wordWrap: "on",
                      readOnly: role === "interviewer",
                    }}
                  />
                </div>
              </div>

              {role === "student" && (
                <div className="run-row">
                  <button className="run-code-btn" onClick={runCode}>
                    Run code
                  </button>

                  <div className="output-console">
                    <pre>{output}</pre>
                  </div>
                </div>
              )}
            </div>

            {/* Discussion tab */}
            <div className={`tab-pane ${activeTab === "chat" ? "" : "hidden"}`}>
              <div className="chat-messages" ref={chatListRef}>
                {messages.length === 0 ? (
                  <p className="chat-empty">No messages yet.</p>
                ) : (
                  messages.map((msg, index) => (
                    <div
                      key={index}
                      className={`chat-message ${
                        msg.sender === role ? "mine" : ""
                      }`}
                    >
                      <strong>{msg.sender}</strong>
                      <span>{msg.message}</span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Latest message preview while on the Code tab */}
            {activeTab === "code" && messages.length > 0 && (
              <button
                className="chat-preview"
                onClick={() => setActiveTab("chat")}
                title="Open discussion"
              >
                <strong>{messages[messages.length - 1].sender}</strong>
                <span>{messages[messages.length - 1].message}</span>
              </button>
            )}

            {/* Message box: always visible */}
            <div className="chat-input">
              <input
                type="text"
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") sendMessage();
                }}
                placeholder={`Message the ${
                  role === "student" ? "interviewer" : "student"
                }...`}
              />

              <button onClick={sendMessage}>Send</button>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

export default InterviewRoomPage;