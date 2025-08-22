import React, { useState } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import { debounce } from "lodash";

const Login = ({ onLogin }) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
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

      // Debug the response to make sure we're getting the right data
      console.log("Login response:", res.data);

      // FIX: Pass token first, then role (to match App.js handleLogin parameters)
      onLogin(res.data.token, res.data.role);
    } catch (e) {
      alert("Login failed: " + (e.response?.data?.error || e.message));
    } finally {
      setIsLoading(false);
    }
  }, 500);

  return (
    <div className="login">
      <p>Username is case-sensitive (e.g., use "owner1")</p>
      <input
        type="text"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        placeholder="Username"
      />
      <input
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Password"
      />
      <button onClick={handleLogin} disabled={isLoading}>
        {isLoading ? "Logging in..." : "Login"}
      </button>
    </div>
  );
};

export default Login;
