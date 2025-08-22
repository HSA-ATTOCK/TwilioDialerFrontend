import React from "react";
import { useNavigate } from "react-router-dom";

function Dashboard({ user }) {
  const navigate = useNavigate();

  // Debug user role
  console.log("Current user role:", user?.role);

  const handleNavigate = (path) => {
    try {
      navigate(path);
    } catch (error) {
      console.error("Navigation failed:", error);
    }
  };

  // Safeguard against missing user prop
  if (!user) {
    return (
      <div className="card">
        Error: User data is missing. Please log in again.
      </div>
    );
  }

  return (
    <div className="dashboard container">
      <h1>Dashboard - {user.role || "Unknown Role"}</h1>
      <button
        onClick={() => handleNavigate("/dialer")}
        className="dashboard-button"
      >
        Go to Dialer
      </button>
      {user.role.toLowerCase() === "owner" && (
        <>
          <button
            onClick={() => handleNavigate("/create-admin")}
            className="dashboard-button"
          >
            Create Admin Account
          </button>
          <button
            onClick={() => handleNavigate("/create-agent")}
            className="dashboard-button"
          >
            Create Agent Account
          </button>
        </>
      )}
      <button
        onClick={() => handleNavigate("/reports")}
        className="dashboard-button"
      >
        View Reports
      </button>
    </div>
  );
}

export default Dashboard;
