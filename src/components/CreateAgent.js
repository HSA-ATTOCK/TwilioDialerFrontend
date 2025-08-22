import React, { useState } from "react";
import axios from "axios";

function CreateAgent({ user }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.post(
        `${process.env.REACT_APP_API_URL}/auth/create-user`,
        { username, password, role: "agent" },
        { headers: { Authorization: `Bearer ${user.token}` } }
      );
      alert("Agent created successfully");
    } catch (err) {
      console.error("Create Agent failed:", err);
      alert("Failed to create agent");
    }
  };

  return (
    <div>
      <h2>Create Agent Account</h2>
      <form onSubmit={handleSubmit}>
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
        <button type="submit">Create</button>
      </form>
    </div>
  );
}

export default CreateAgent;
