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
  // Add ref to track Twilio device across components
  const [twilioDeviceRef, setTwilioDeviceRef] = useState(null);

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

  // FIXED: Proper logout with Twilio cleanup and server-side logout
  const handleLogout = async () => {
    console.log("=== STARTING COMPLETE LOGOUT ===");

    try {
      // 1. Clean up Twilio device FIRST (most important for your issue)
      if (twilioDeviceRef) {
        console.log("🔄 Cleaning up Twilio device...");
        try {
          // Disconnect any active calls
          if (twilioDeviceRef.disconnectAll) {
            twilioDeviceRef.disconnectAll();
          }

          // Destroy the device to stop all WebSocket connections and heartbeats
          if (twilioDeviceRef.destroy) {
            twilioDeviceRef.destroy();
          }

          console.log("✅ Twilio device cleaned up successfully");
        } catch (twilioError) {
          console.error("⚠️ Error cleaning up Twilio device:", twilioError);
          // Continue with logout even if Twilio cleanup fails
        }

        // Clear the device reference
        setTwilioDeviceRef(null);
      } else {
        console.log("ℹ️ No Twilio device to clean up");
      }

      // 2. Call server-side logout to invalidate token
      if (user && user.token) {
        console.log("🔄 Calling server-side logout...");
        try {
          await axios.post(
            `${process.env.REACT_APP_API_URL}/auth/logout`,
            {},
            {
              headers: { Authorization: `Bearer ${user.token}` },
              timeout: 5000, // 5 second timeout
            }
          );
          console.log("✅ Server-side logout successful");
        } catch (serverError) {
          console.error("⚠️ Server-side logout failed:", serverError.message);
          // Continue with local logout even if server logout fails
        }
      }

      // 3. Clear local storage and state
      console.log("🔄 Clearing local storage and state...");
      localStorage.removeItem("token");
      setUser(null);

      console.log("✅ LOGOUT COMPLETED SUCCESSFULLY");
    } catch (error) {
      console.error("❌ Error during logout:", error);
      // Even if there are errors, still clear local state
      localStorage.removeItem("token");
      setUser(null);
      setTwilioDeviceRef(null);
    }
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
                    element={
                      <Dialer
                        userId={user.token}
                        role={user.role}
                        onDeviceReady={setTwilioDeviceRef}
                      />
                    }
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
