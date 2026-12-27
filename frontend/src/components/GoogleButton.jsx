import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import API from "../services/api";

const SCRIPT = "https://accounts.google.com/gsi/client";

function loadGoogle() {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts) return resolve();

    let script = document.querySelector(`script[src="${SCRIPT}"]`);
    if (!script) {
      script = document.createElement("script");
      script.src = SCRIPT;
      script.async = true;
      document.head.appendChild(script);
    }
    script.addEventListener("load", resolve);
    script.addEventListener("error", reject);
  });
}

function GoogleButton() {
  const holder = useRef(null);
  const navigate = useNavigate();
  const [clientId, setClientId] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    API.get("/auth/google-config")
      .then((res) => setClientId(res.data.clientId))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (!clientId) return;
    let active = true;

    const signIn = async ({ credential }) => {
      try {
        const res = await API.post("/auth/google", { credential });
        const { token, user } = res.data;

        localStorage.setItem("token", token);
        localStorage.setItem("user", JSON.stringify(user));
        localStorage.setItem("isLoggedIn", "true");
        localStorage.setItem("role", user.role);

        navigate(user.role === "admin" ? "/admin" : "/dashboard");
      } catch (err) {
        setError(err.response?.data?.message || "Google sign-in failed.");
      }
    };

    loadGoogle()
      .then(() => {
        if (!active || !holder.current) return;
        window.google.accounts.id.initialize({ client_id: clientId, callback: signIn });
        window.google.accounts.id.renderButton(holder.current, {
          theme: "outline",
          size: "large",
          text: "continue_with",
          width: Math.min(356, holder.current.offsetWidth),
        });
      })
      .catch(() => setError("Could not load Google sign-in."));

    return () => {
      active = false;
    };
  }, [clientId, navigate]);

  if (!clientId) return null;

  return (
    <div className="google-signin">
      <p className="auth-divider">or</p>
      <div ref={holder} />
      {error && <p className="auth-message" role="alert">{error}</p>}
    </div>
  );
}

export default GoogleButton;