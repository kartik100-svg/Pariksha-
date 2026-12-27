import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import API from "../services/api";
import GoogleButton from "../components/GoogleButton";
import AuthLayout from "../components/AuthLayout";

function Register() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("student");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    setBusy(true);

    try {
      await API.post("/auth/register", { name, email, password, role });
      alert("Registration successful. Please log in.");
      navigate("/login");
    } catch (err) {
      setError(err.response?.data?.message || "Registration failed. Please try again.");
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Create your account" subtitle="Start practicing on Pariksha.">
      <form onSubmit={handleRegister}>
        <label>
          Name
          <input type="text" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          Email
          <input type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label>
          Password (at least 8 characters)
          <input type="password" autoComplete="new-password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <label>
          Role
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            <option value="student">Student</option>
            <option value="admin">Teacher / Admin</option>
          </select>
        </label>
        {error && <p className="auth-message" role="alert">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? "Creating account..." : "Register"}</button>
      </form>

      <div className="gauth-google">
        <GoogleButton />
      </div>

      <p className="auth-switch">Already registered? <Link to="/login">Log in</Link></p>
    </AuthLayout>
  );
}

export default Register;