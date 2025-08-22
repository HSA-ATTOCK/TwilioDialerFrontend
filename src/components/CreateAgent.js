import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import "../styles/CreateUser.css";

const CreateAgent = ({ user }) => {
  const [formData, setFormData] = useState({
    username: "",
    password: "",
    confirmPassword: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState({ text: "", type: "" });

  const navigate = useNavigate();

  // Check if user has permission
  if (!user || (user.role !== "owner" && user.role !== "admin")) {
    return (
      <div className="create-user-container">
        <div className="page-header">
          <button onClick={() => navigate("/")} className="back-button">
            ← Back to Dashboard
          </button>
          <h1>Access Denied</h1>
        </div>
        <div className="error-message">
          <p>Only owners and admins can create agent accounts.</p>
        </div>
      </div>
    );
  }

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
    // Clear message when user starts typing
    if (message.text) {
      setMessage({ text: "", type: "" });
    }
  };

  const validateForm = () => {
    if (!formData.username || formData.username.length < 3) {
      return "Username must be at least 3 characters long";
    }
    if (!/^[a-zA-Z0-9]+$/.test(formData.username)) {
      return "Username can only contain letters and numbers";
    }
    if (!formData.password || formData.password.length < 6) {
      return "Password must be at least 6 characters long";
    }
    if (formData.password !== formData.confirmPassword) {
      return "Passwords do not match";
    }
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const validationError = validateForm();
    if (validationError) {
      setMessage({ text: validationError, type: "error" });
      return;
    }

    setIsLoading(true);
    setMessage({ text: "", type: "" });

    try {
      const response = await axios.post(
        `${process.env.REACT_APP_API_URL}/auth/create-user`,
        {
          username: formData.username.toLowerCase(),
          password: formData.password,
          role: "agent",
        },
        {
          headers: { Authorization: `Bearer ${user.token}` },
        }
      );

      if (response.data.success) {
        setMessage({
          text: "Agent account created successfully!",
          type: "success",
        });
        setFormData({ username: "", password: "", confirmPassword: "" });

        // Auto redirect after 2 seconds
        setTimeout(() => {
          navigate("/");
        }, 2000);
      }
    } catch (error) {
      const errorMessage =
        error.response?.data?.error || "Failed to create agent account";
      setMessage({ text: errorMessage, type: "error" });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="create-user-container">
      <div className="page-header">
        <button onClick={() => navigate("/")} className="back-button">
          ← Back to Dashboard
        </button>
        <h1>Create Agent Account</h1>
        <p className="page-subtitle">Add a new agent to the system</p>
      </div>

      <div className="form-container">
        <div className="form-card">
          <div className="form-icon">👤</div>

          <form onSubmit={handleSubmit} className="create-user-form">
            <div className="input-group">
              <label htmlFor="username">Username</label>
              <input
                type="text"
                id="username"
                name="username"
                value={formData.username}
                onChange={handleInputChange}
                placeholder="Enter agent username"
                required
                minLength="3"
                maxLength="20"
                disabled={isLoading}
              />
              <small className="input-hint">
                3-20 characters, letters and numbers only
              </small>
            </div>

            <div className="input-group">
              <label htmlFor="password">Password</label>
              <input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleInputChange}
                placeholder="Enter password"
                required
                minLength="6"
                disabled={isLoading}
              />
              <small className="input-hint">Minimum 6 characters</small>
            </div>

            <div className="input-group">
              <label htmlFor="confirmPassword">Confirm Password</label>
              <input
                type="password"
                id="confirmPassword"
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleInputChange}
                placeholder="Confirm password"
                required
                disabled={isLoading}
              />
            </div>

            {message.text && (
              <div className={`message ${message.type}`}>{message.text}</div>
            )}

            <div className="button-group">
              <button
                type="button"
                onClick={() => navigate("/")}
                className="cancel-button"
                disabled={isLoading}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="submit-button"
                disabled={isLoading}
              >
                {isLoading ? (
                  <span className="loading-spinner">Creating...</span>
                ) : (
                  "Create Agent"
                )}
              </button>
            </div>
          </form>
        </div>

        <div className="info-panel">
          <h3>Agent Privileges</h3>
          <ul>
            <li>✓ Access to dialer functionality</li>
            <li>✓ Can make and receive calls</li>
            <li>✓ View own call reports</li>
            <li>✗ Cannot create other accounts</li>
            <li>✗ Cannot access admin features</li>
          </ul>

          <div className="tips">
            <h4>Tips for Agent Setup:</h4>
            <ul>
              <li>Choose a memorable username</li>
              <li>Use a strong password</li>
              <li>Agent will need to change password on first login</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateAgent;
