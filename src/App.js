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
import axios from "axios";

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
      return <h1>Something went wrong. Please try again later.</h1>;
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
          console.log("Auth verify response:", res.data); // Debug the response
          console.log("Token being used:", token);
          console.log("Role from response:", res.data.role);

          // The response should be { role: "owner" } from your auth.js
          setUser({
            token,
            role: res.data.role, // This should now be "owner", not the token
          });
        })
        .catch((err) => {
          console.error("Auth verify failed:", err);
          localStorage.removeItem("token");
          setUser(null);
        })
        .finally(() => setLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const handleLogin = (token, role) => {
    console.log("Login data received:", { token, role }); // Debug login data

    // Validate that we have the correct data types
    if (typeof token !== "string" || token.length < 10) {
      console.error("Invalid token received:", token);
      return;
    }

    if (typeof role !== "string" || role.length > 20) {
      console.error("Invalid role received:", role);
      return;
    }

    localStorage.setItem("token", token);
    setUser({ token, role });
  };

  const handleLogout = async () => {
    localStorage.removeItem("token");
    setUser(null);
    console.log("Local logout completed");
  };

  if (loading) return <div>Loading...</div>;

  return (
    <Router>
      <ErrorBoundary>
        <div className="App">
          {user ? (
            <>
              <header>
                <h1>Twilio Dialer</h1>
                <button onClick={handleLogout}>Logout</button>
              </header>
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
                <Route path="/reports" element={<ViewReports user={user} />} />
                <Route path="*" element={<Navigate to="/" />} />
              </Routes>
            </>
          ) : (
            <Routes>
              <Route path="/login" element={<Login onLogin={handleLogin} />} />
              <Route path="*" element={<Navigate to="/login" />} />
            </Routes>
          )}
        </div>
      </ErrorBoundary>
    </Router>
  );
}

export default App;
