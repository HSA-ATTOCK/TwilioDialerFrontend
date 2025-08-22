import React, { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { debounce } from "lodash";
import "../styles/Login.css"; // Import CSS

const Login = ({ onLogin }) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = debounce(async () => {
    if (isLoading) return;
    setIsLoading(true);
    try {
      const res = await axios.post(
        `${process.env.REACT_APP_API_URL}/auth/login`,
        {
          username: username.trim().toLowerCase(),
          password: password.trim(),
        }
      );
      localStorage.setItem("token", res.data.token);

      console.log("Login response:", res.data);
      onLogin(res.data.token, res.data.role);
    } catch (e) {
      alert("Login failed: " + (e.response?.data?.error || e.message));
    } finally {
      setIsLoading(false);
    }
  }, 500);

  return (
    <div className="login-container">
      <div className="login-box">
        <h2 className="login-title">Welcome Back 👋</h2>
        <p className="login-subtitle">
          Username is case-sensitive (e.g., use <strong>owner1</strong>)
        </p>

        <input
          type="text"
          className="login-input"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="Username"
        />

        {/* Password Input with Eye Button */}
        <div className="password-wrapper">
          <input
            type={showPassword ? "text" : "password"}
            className="login-input"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
          />
          <button
            type="button"
            className="eye-button"
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? "🙈" : "👁️"}
          </button>
        </div>

        <button
          className="login-button"
          onClick={handleLogin}
          disabled={isLoading}
        >
          {isLoading ? "Logging in..." : "Login"}
        </button>
      </div>
    </div>
  );
};

export default Login;
