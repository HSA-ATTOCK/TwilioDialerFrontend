import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import "../styles/ManageUsers.css";

const ManageUsers = ({ user }) => {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);

  const navigate = useNavigate();
  const BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:5000";

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError(null);

      const response = await axios.get(`${BASE_URL}/dial/users`, {
        headers: { Authorization: `Bearer ${user.token}` },
      });

      const data = response.data;
      if (Array.isArray(data)) {
        setUsers(data);
      } else {
        console.error("Unexpected response for users:", data);
        setError("Invalid response format from server");
        setUsers([]);
      }
    } catch (err) {
      console.error("Error fetching users:", err);

      if (err.code === "ERR_NETWORK") {
        setError(
          "Cannot connect to server. Make sure your backend is running."
        );
      } else if (err.response?.status === 401) {
        setError("Authentication failed. Please log in again.");
      } else {
        setError(err.response?.data?.error || "Failed to fetch users");
      }
      setUsers([]);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteUser = async (userId, username) => {
    try {
      const response = await axios.delete(`${BASE_URL}/dial/users/${userId}`, {
        headers: { Authorization: `Bearer ${user.token}` },
      });

      setUsers(users.filter((u) => u._id !== userId));
      setDeleteConfirm(null);
      alert(response.data.message || `User ${username} deleted successfully`);

      // Refresh the list to see any cascade deletions
      fetchUsers();
    } catch (err) {
      console.error("Error deleting user:", err);
      alert(err.response?.data?.error || "Failed to delete user");
    }
  };

  const confirmDelete = (userId, username, userRole) => {
    setDeleteConfirm({ userId, username, userRole });
  };

  const getHierarchyDisplay = (userData) => {
    if (user.role !== "owner") return null;

    if (userData.role === "admin") {
      return <span className="hierarchy-info">Direct Report</span>;
    } else if (userData.role === "agent") {
      if (userData.createdByInfo?.role === "admin") {
        return (
          <span className="hierarchy-info">
            Agent via {userData.createdByInfo.username}
          </span>
        );
      } else {
        return <span className="hierarchy-info">Direct Agent</span>;
      }
    }
    return null;
  };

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
          <p>You don't have permission to manage users.</p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="manage-users-container">
        <div className="page-header">
          <button onClick={() => navigate("/")} className="back-button">
            ← Back to Dashboard
          </button>
          <h1>Manage Users</h1>
        </div>
        <div className="loading">
          <p>Loading users...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="manage-users-container">
        <div className="page-header">
          <button onClick={() => navigate("/")} className="back-button">
            ← Back to Dashboard
          </button>
          <h1>Manage Users</h1>
        </div>
        <div className="error-message">
          <h3>Error Loading Users</h3>
          <p>{error}</p>
          <button onClick={fetchUsers}>Retry</button>
        </div>
      </div>
    );
  }

  const getPageTitle = () => {
    switch (user.role) {
      case "owner":
        return "All Users & Hierarchy";
      case "admin":
        return "My Agents";
      default:
        return "Users";
    }
  };

  const getNoUsersMessage = () => {
    switch (user.role) {
      case "owner":
        return "No users found. Create some admins or agents to see them here.";
      case "admin":
        return "No agents found. Create some agents to see them here.";
      default:
        return "No users found.";
    }
  };

  return (
    <div className="manage-users-container">
      <div className="page-header">
        <button onClick={() => navigate("/")} className="back-button">
          ← Back to Dashboard
        </button>
        <h1>{getPageTitle()}</h1>
      </div>

      <div className="users-header">
        <div className="users-actions">
          <button onClick={fetchUsers} className="refresh-btn">
            Refresh
          </button>
          <span className="user-count">
            {users.length} user{users.length !== 1 ? "s" : ""}
          </span>
        </div>
      </div>

      {users.length === 0 ? (
        <div className="no-users">
          <p>{getNoUsersMessage()}</p>
        </div>
      ) : (
        <div className="table-container">
          <table className="users-table">
            <thead>
              <tr>
                <th>Username</th>
                <th>Role</th>
                {user.role === "owner" && <th>Hierarchy</th>}
                <th>Created At</th>
                <th>Created By</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((managedUser) => (
                <tr key={managedUser._id}>
                  <td>{managedUser.username}</td>
                  <td>
                    <span className={`role-badge role-${managedUser.role}`}>
                      {managedUser.role}
                    </span>
                  </td>
                  {user.role === "owner" && (
                    <td>{getHierarchyDisplay(managedUser)}</td>
                  )}
                  <td>
                    {new Date(managedUser.createdAt).toLocaleDateString()}
                  </td>
                  <td>
                    {managedUser.createdBy?.username || "Unknown"}
                    {managedUser.createdBy?.role && (
                      <span
                        className={`role-indicator role-${managedUser.createdBy.role}`}
                      >
                        ({managedUser.createdBy.role})
                      </span>
                    )}
                  </td>
                  <td>
                    <button
                      onClick={() =>
                        confirmDelete(
                          managedUser._id,
                          managedUser.username,
                          managedUser.role
                        )
                      }
                      className="delete-btn"
                      title={`Delete ${managedUser.username}`}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Enhanced Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="modal-overlay">
          <div className="modal">
            <h3>Confirm Delete</h3>
            <p>
              Are you sure you want to delete user{" "}
              <strong>{deleteConfirm.username}</strong>?
            </p>
            {deleteConfirm.userRole === "admin" && user.role === "owner" && (
              <div className="warning-message">
                <strong>Warning:</strong> Deleting this admin will also delete
                all agents they created and all associated call records.
              </div>
            )}
            <p>
              This action cannot be undone and will delete all their call
              records
              {deleteConfirm.userRole === "admin"
                ? " and associated agents"
                : ""}
              .
            </p>
            <div className="modal-actions">
              <button
                onClick={() =>
                  handleDeleteUser(deleteConfirm.userId, deleteConfirm.username)
                }
                className="delete-btn"
              >
                Yes, Delete
              </button>
              <button
                onClick={() => setDeleteConfirm(null)}
                className="cancel-btn"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ManageUsers;
