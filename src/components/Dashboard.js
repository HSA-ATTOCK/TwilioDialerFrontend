import React from "react";
import { useNavigate } from "react-router-dom";
import "../styles/Dashboard.css";

function Dashboard({ user }) {
  const navigate = useNavigate();

  const handleNavigate = (path) => {
    try {
      navigate(path);
    } catch (error) {
      console.error("Navigation failed:", error);
    }
  };

  if (!user) {
    return (
      <div className="error-container">
        <div className="error-card">
          <h2>Error</h2>
          <p>User data is missing. Please log in again.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h1>Welcome to Twilio Dialer</h1>
        <p className="user-info">
          Logged in as:{" "}
          <span className="role-badge role-{user.role}">{user.role}</span>
        </p>
      </div>

      <div className="dashboard-grid">
        {/* Dialer Card */}
        <div className="dashboard-card">
          <div className="card-icon">📞</div>
          <h3>Dialer</h3>
          <p>Make and manage phone calls</p>
          <button
            onClick={() => handleNavigate("/dialer")}
            className="card-button primary"
          >
            Open Dialer
          </button>
        </div>

        {/* Reports Card */}
        <div className="dashboard-card">
          <div className="card-icon">📊</div>
          <h3>Reports</h3>
          <p>View call reports and analytics</p>
          <button
            onClick={() => handleNavigate("/reports")}
            className="card-button secondary"
          >
            View Reports
          </button>
        </div>

        {/* Owner/Admin Only Cards */}
        {(user.role === "owner" || user.role === "admin") && (
          <>
            <div className="dashboard-card">
              <div className="card-icon">👨‍💼</div>
              <h3>Create Admin</h3>
              <p>Add new administrator accounts</p>
              <button
                onClick={() => handleNavigate("/create-admin")}
                className="card-button success"
                disabled={user.role !== "owner"}
              >
                {user.role === "owner" ? "Create Admin" : "Owner Only"}
              </button>
            </div>

            <div className="dashboard-card">
              <div className="card-icon">👤</div>
              <h3>Create Agent</h3>
              <p>Add new agent accounts</p>
              <button
                onClick={() => handleNavigate("/create-agent")}
                className="card-button info"
              >
                Create Agent
              </button>
            </div>
          </>
        )}
      </div>

      {/* Quick Stats Section */}
      <div className="quick-stats">
        <h3>Quick Stats</h3>
        <div className="stats-grid">
          <div className="stat-item">
            <div className="stat-number">--</div>
            <div className="stat-label">Total Calls Today</div>
          </div>
          <div className="stat-item">
            <div className="stat-number">--</div>
            <div className="stat-label">Active Sessions</div>
          </div>
          <div className="stat-item">
            <div className="stat-number">{user.role}</div>
            <div className="stat-label">Your Role</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
