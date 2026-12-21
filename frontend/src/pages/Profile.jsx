
import { useEffect, useState } from "react";
import API from "../services/api";
import "./Profile.css";

function Profile() {
  const [userData, setUserData] = useState({
    name: "",
    email: "",
    role: "",
    phone: "",
    skills: "",
    experience: "",
    bio: "",
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await API.get("/auth/me");
      const user = response.data.user;

      setUserData({
        name: user.name || "",
        email: user.email || "",
        role: user.role || "",
        phone: user.phone || "",
        skills: user.skills || "",
        experience: user.experience || "",
        bio: user.bio || "",
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to load your profile. Please log in again."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;

    setUserData((prev) => ({
      ...prev,
      [name]: value,
    }));

    setSuccess("");
  };

  const handleSave = async (e) => {
    e.preventDefault();

    try {
      setSaving(true);
      setError("");
      setSuccess("");

      const response = await API.put("/auth/profile", {
        name: userData.name,
        phone: userData.phone,
        skills: userData.skills,
        experience: userData.experience,
        bio: userData.bio,
      });

      const user = response.data.user;

      setUserData((prev) => ({
        ...prev,
        name: user.name || "",
        email: user.email || "",
        role: user.role || "",
        phone: user.phone || "",
        skills: user.skills || "",
        experience: user.experience || "",
        bio: user.bio || "",
      }));

      // Keep the existing frontend user details in sync if stored.
      const storedUser = localStorage.getItem("user");

      if (storedUser) {
        try {
          const parsedUser = JSON.parse(storedUser);

          localStorage.setItem(
            "user",
            JSON.stringify({
              ...parsedUser,
              name: user.name,
              email: user.email,
              role: user.role,
            })
          );
        } catch {
          // Profile remains saved in the database.
        }
      }

      setSuccess("Your profile has been updated successfully.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Unable to update profile. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  const getInitial = () => {
    return userData.name?.trim()?.charAt(0)?.toUpperCase() || "U";
  };

  if (loading) {
    return (
      <div className="profile-page">
        <div className="profile-loading">
          <div className="profile-spinner"></div>
          <p>Loading your profile...</p>
        </div>
      </div>
    );
  }

  if (error && !userData.email) {
    return (
      <div className="profile-page">
        <div className="profile-error-card">
          <h2>Unable to load profile</h2>
          <p>{error}</p>
          <button type="button" onClick={fetchProfile}>
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="profile-page">
      <div className="profile-container">
        <div className="profile-heading">
          <div>
            <span className="profile-eyebrow">
              ACCOUNT SETTINGS
            </span>
            <h1>My Profile</h1>
            <p>Manage your personal information and professional details.</p>
          </div>
        </div>

        <div className="profile-card">
          <div className="profile-top">
            <div className="profile-avatar">
              {getInitial()}
            </div>

            <div className="profile-user-info">
              <h2>{userData.name || "Your Name"}</h2>
              <p>{userData.email}</p>
              <span className="profile-role">
                {userData.role}
              </span>
            </div>
          </div>

          <form className="profile-form" onSubmit={handleSave}>
            <div className="profile-section-heading">
              <h3>Personal Information</h3>
              <p>Your basic account details.</p>
            </div>

            <div className="profile-grid">
              <div className="profile-field">
                <label htmlFor="profile-name">Full Name</label>
                <input
                  id="profile-name"
                  type="text"
                  name="name"
                  placeholder="Enter your full name"
                  value={userData.name}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="profile-field">
                <label htmlFor="profile-email">Email Address</label>
                <input
                  id="profile-email"
                  type="email"
                  value={userData.email}
                  readOnly
                  disabled
                />
                <small>Email is linked to your login account.</small>
              </div>

              <div className="profile-field">
                <label htmlFor="profile-phone">Phone Number</label>
                <input
                  id="profile-phone"
                  type="tel"
                  name="phone"
                  placeholder="Enter your phone number"
                  value={userData.phone}
                  onChange={handleChange}
                />
              </div>

              <div className="profile-field">
                <label htmlFor="profile-experience">
                  Experience / Designation
                </label>
                <input
                  id="profile-experience"
                  type="text"
                  name="experience"
                  placeholder="e.g. Frontend Developer"
                  value={userData.experience}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div className="profile-section-heading">
              <h3>Professional Information</h3>
              <p>Tell others about your skills and experience.</p>
            </div>

            <div className="profile-field">
              <label htmlFor="profile-skills">Skills</label>
              <input
                id="profile-skills"
                type="text"
                name="skills"
                placeholder="e.g. React, JavaScript, Node.js"
                value={userData.skills}
                onChange={handleChange}
              />
            </div>

            <div className="profile-field">
              <label htmlFor="profile-bio">About You</label>
              <textarea
                id="profile-bio"
                name="bio"
                rows="5"
                placeholder="Write something about yourself..."
                value={userData.bio}
                onChange={handleChange}
              />
            </div>

            {error && (
              <div className="profile-message profile-message-error">
                {error}
              </div>
            )}

            {success && (
              <div className="profile-message profile-message-success">
                {success}
              </div>
            )}

            <div className="profile-actions">
              <button
                type="submit"
                className="profile-save-btn"
                disabled={saving}
              >
                {saving ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default Profile;
