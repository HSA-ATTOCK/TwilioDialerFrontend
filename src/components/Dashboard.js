import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import "../styles/Dashboard.css";

function Dashboard({ user }) {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalCallsToday: "--",
    activeSessions: "--",
    totalCalls: "--",
  });
  const [loading, setLoading] = useState(true);

  const BASE_URL = process.env.REACT_APP_API_URL;

  useEffect(() => {
    const fetchStats = async () => {
      if (!user || !user.token) {
        setLoading(false);
        return;
      }

      try {
        const response = await axios.get(`${BASE_URL}/dial/stats`, {
          headers: { Authorization: `Bearer ${user.token}` },
        });
        setStats(response.data);
      } catch (error) {
        console.error("Failed to fetch stats:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchStats();
  }, [BASE_URL, user]);

  const handleNavigate = (path) => {
    try {
      navigate(path);
    } catch (error) {
      console.error("Navigation failed:", error);
    }
  };

  const handleLogout = async () => {
    try {
      if (user && user.token) {
        await axios.post(
          `${BASE_URL}/auth/logout`,
          {},
          {
            headers: { Authorization: `Bearer ${user.token}` },
          }
        );
      }
      // Clear local storage or session
      localStorage.removeItem("user");
      sessionStorage.removeItem("user");
      navigate("/login");
    } catch (error) {
      console.error("Logout failed:", error);
      // Still redirect even if logout request fails
      navigate("/login");
    }
  };

  if (!user) {
    return (
      <div className="error-container">
        <div className="error-card">
          <h2>Error</h2>
          <p>User data is missing. Please log in again.</p>
          <button
            onClick={() => navigate("/login")}
            className="card-button primary"
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <div className="header-content">
          <div>
            {/* <h1>Welcome to HSA's Dialer</h1> */}
            <p className="user-info">
              Logged in as:{" "}
              <span className={`role-badge role-${user.role}`}>
                {user.role}
              </span>
            </p>
          </div>
          {/* <button onClick={handleLogout} className="logout-button">
            Logout
          </button> */}
        </div>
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

        {/* User Management Cards */}
        {(user.role === "owner" || user.role === "admin") && (
          <>
            <div className="dashboard-card">
              <div className="card-icon">👥</div>
              <h3>Manage Users</h3>
              <p>
                View and manage{" "}
                {user.role === "owner" ? "admins & agents" : "agents"}
              </p>
              <button
                onClick={() => handleNavigate("/manage-users")}
                className="card-button info"
              >
                Manage Users
              </button>
            </div>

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

        {/* Owner Only - Upload Numbers */}
        {user.role === "owner" && (
          <div className="dashboard-card">
            <div className="card-icon">📋</div>
            <h3>Upload Numbers</h3>
            <p>Upload automated dialing numbers</p>
            <button
              onClick={() => handleNavigate("/upload-numbers")}
              className="card-button warning"
            >
              Upload Numbers
            </button>
          </div>
        )}
      </div>

      {/* Quick Stats Section */}
      <div className="quick-stats">
        <h3>Quick Stats</h3>
        <div className="stats-grid">
          <div className="stat-item">
            <div className="stat-number">
              {loading ? "--" : stats.totalCallsToday}
            </div>
            <div className="stat-label">Calls Today</div>
          </div>
          <div className="stat-item">
            <div className="stat-number">
              {loading ? "--" : stats.activeSessions}
            </div>
            <div className="stat-label">Active Sessions</div>
          </div>
          <div className="stat-item">
            <div className="stat-number">
              {loading ? "--" : stats.totalCalls}
            </div>
            <div className="stat-label">Total Calls</div>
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
