import React, { useState, useEffect } from "react";
import axios from "axios";

const Reports = ({ user }) => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filteredLogs, setFilteredLogs] = useState([]);

  const BASE_URL = process.env.REACT_APP_API_URL;

  useEffect(() => {
    const fetchReports = async () => {
      if (!user || !user.token) {
        setError("Authentication required. Please log in again.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);

        const response = await axios.get(`${BASE_URL}/dial/reports`, {
          headers: {
            Authorization: `Bearer ${user.token}`,
            "Content-Type": "application/json",
          },
        });

        setLogs(response.data);

        // Apply role-based filtering
        filterLogsByRole(response.data, user.role, user.id);
      } catch (err) {
        console.error("Fetch reports failed:", err);

        if (err.response?.status === 401) {
          setError("Session expired. Please log in again.");
        } else if (err.response?.status === 403) {
          setError("Access denied. You don't have permission to view reports.");
        } else if (err.response?.status === 404) {
          setError("Reports endpoint not found. Please contact support.");
        } else if (err.code === "NETWORK_ERROR") {
          setError("Network error. Please check your connection.");
        } else {
          setError(
            err.response?.data?.message ||
              "Failed to load reports. Please try again."
          );
        }
      } finally {
        setLoading(false);
      }
    };

    fetchReports();
  }, [BASE_URL, user]);

  const filterLogsByRole = (allLogs, userRole, userId) => {
    let filtered = [];

    switch (userRole) {
      case "owner":
        // Owner can see all reports
        filtered = allLogs;
        break;
      case "admin":
        // Admin can see their own reports and their agents' reports
        filtered = allLogs.filter(
          (log) =>
            log.userId === userId ||
            log.userRole === "agent" ||
            (log.createdBy && log.createdBy === userId)
        );
        break;
      case "agent":
        // Agent can only see their own reports
        filtered = allLogs.filter((log) => log.userId === userId);
        break;
      default:
        filtered = [];
    }

    setFilteredLogs(filtered);
  };

  const exportCSV = async () => {
    try {
      const response = await axios.get(`${BASE_URL}/dial/export-csv`, {
        headers: { Authorization: `Bearer ${user.token}` },
        responseType: "blob",
      });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute(
        "download",
        `reports_${new Date().toISOString().split("T")[0]}.csv`
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      setError("Failed to export CSV. Please try again.");
    }
  };

  if (loading) {
    return (
      <div className="reports-container">
        <div className="loading">
          <p>Loading reports...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="reports-container">
        <div className="error-message">
          <h3>Error Loading Reports</h3>
          <p>{error}</p>
          <button onClick={() => window.location.reload()}>Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div className="reports-container">
      <div className="reports-header">
        <h2>
          {user.role === "owner"
            ? "All Reports"
            : user.role === "admin"
            ? "Admin & Agent Reports"
            : "My Reports"}
        </h2>
        <div className="reports-actions">
          <button onClick={exportCSV} className="export-btn">
            Export CSV
          </button>
          <span className="report-count">
            {filteredLogs.length} record{filteredLogs.length !== 1 ? "s" : ""}
          </span>
        </div>
      </div>

      {filteredLogs.length === 0 ? (
        <div className="no-reports">
          <p>No reports available.</p>
        </div>
      ) : (
        <div className="table-container">
          <table className="reports-table">
            <thead>
              <tr>
                <th>Phone Number</th>
                <th>Duration</th>
                <th>Disposition</th>
                <th>Date/Time</th>
                {user.role === "owner" && <th>User</th>}
                {user.role === "admin" && <th>Agent</th>}
              </tr>
            </thead>
            <tbody>
              {filteredLogs.map((log) => (
                <tr key={log._id}>
                  <td>{log.phoneNumber}</td>
                  <td>{log.duration || "N/A"}</td>
                  <td>
                    <span
                      className={`disposition ${log.disposition?.toLowerCase()}`}
                    >
                      {log.disposition || "Unknown"}
                    </span>
                  </td>
                  <td>
                    {log.createdAt
                      ? new Date(log.createdAt).toLocaleString()
                      : "N/A"}
                  </td>
                  {user.role === "owner" && (
                    <td>{log.userName || log.userEmail || "Unknown"}</td>
                  )}
                  {user.role === "admin" && log.userRole === "agent" && (
                    <td>{log.userName || log.userEmail || "Unknown"}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default Reports;
