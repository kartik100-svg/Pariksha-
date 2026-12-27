import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import API from "../services/api";
import GoogleButton from "../components/GoogleButton";
import AuthLayout from "../components/AuthLayout";

function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("student");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);

    try {
      const res = await API.post("/auth/login", { email, password, role });
      const { token, user } = res.data;

      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(user));
      localStorage.setItem("isLoggedIn", "true");
      localStorage.setItem("role", user.role);

      navigate(user.role === "admin" ? "/admin" : "/dashboard");
    } catch (err) {
      setError(err.response?.data?.message || "Login failed. Please try again.");
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Log in to continue to Pariksha.">
      <form onSubmit={handleLogin}>
        <label>
          Email
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Password
          <input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <label>
          Role
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="student">Student</option>
            <option value="admin">Admin / Teacher</option>
          </select>
        </label>
        {error && <p className="auth-message" role="alert">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? "Logging in..." : "Log in"}</button>
      </form>

      <div className="gauth-google">
        <GoogleButton />
      </div>

      <p className="auth-switch">New here? <Link to="/register">Create an account</Link></p>
    </AuthLayout>
  );
}

export default Login;