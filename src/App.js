import React, { useState, useEffect, Component } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import Dashboard from "./components/Dashboard";
import Dialer from "./components/Dialer";
import CreateAdmin from "./components/CreateAdmin";
import CreateAgent from "./components/CreateAgent";
import ViewReports from "./components/ViewReports";
import Login from "./components/Login";
import ManageUsers from "./components/ManageUsers";
import UploadNumbers from "./components/UploadNumbers";
import axios from "axios";
import "./App.css"; // ✅ Import the CSS for App only

class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error("Error caught by boundary:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <h1 className="error-message">
          Something went wrong. Please try again later.
        </h1>
      );
    }
    return this.props.children;
  }
}

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      axios
        .get(`${process.env.REACT_APP_API_URL}/auth/verify`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        .then((res) => {
          setUser({
            token,
            role: res.data.role,
          });
        })
        .catch(() => {
          localStorage.removeItem("token");
          setUser(null);
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const handleLogin = (token, role) => {
    if (typeof token !== "string" || token.length < 10) return;
    if (typeof role !== "string" || role.length > 20) return;

    localStorage.setItem("token", token);
    setUser({ token, role });
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    setUser(null);
  };

  if (loading) return <div className="loading">Loading...</div>;

  return (
    <Router>
      <ErrorBoundary>
        <div className="app-container">
          {user ? (
            <>
              <header className="app-header">
                <h1 className="app-title">HSA's Dialer</h1>
                <button onClick={handleLogout} className="logout-button">
                  Logout
                </button>
              </header>
              <main className="app-main">
                <Routes>
                  <Route path="/" element={<Dashboard user={user} />} />
                  <Route
                    path="/dialer"
                    element={<Dialer userId={user.token} role={user.role} />}
                  />
                  <Route
                    path="/create-admin"
                    element={<CreateAdmin user={user} />}
                  />
                  <Route
                    path="/create-agent"
                    element={<CreateAgent user={user} />}
                  />
                  <Route
                    path="/reports"
                    element={<ViewReports user={user} />}
                  />
                  <Route
                    path="/manage-users"
                    element={<ManageUsers user={user} />}
                  />
                  <Route
                    path="/upload-numbers"
                    element={<UploadNumbers user={user} />}
                  />
                  <Route path="*" element={<Navigate to="/" />} />
                </Routes>
              </main>
            </>
          ) : (
            <main className="app-main">
              <Routes>
                <Route
                  path="/login"
                  element={<Login onLogin={handleLogin} />}
                />
                <Route path="*" element={<Navigate to="/login" />} />
              </Routes>
            </main>
          )}
        </div>
      </ErrorBoundary>
    </Router>
  );
}

export default App;
