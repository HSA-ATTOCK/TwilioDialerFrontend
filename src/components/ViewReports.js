// src/components/ViewReports.jsx
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import { saveAs } from "file-saver";
import "../styles/ViewReports.css";

function ViewReports({ user }) {
  const [reports, setReports] = useState([]);
  const [filteredReports, setFilteredReports] = useState([]);
  const [selectedReport, setSelectedReport] = useState(null);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const navigate = useNavigate();

  // ✅ Fetch reports
  useEffect(() => {
    const fetchReports = async () => {
      setLoading(true);
      setError(null);

      try {
        const res = await axios.get(
          `${process.env.REACT_APP_API_URL}/dial/reports`,
          { headers: { Authorization: `Bearer ${user.token}` } }
        );

        if (Array.isArray(res.data)) {
          setReports(res.data);
          setFilteredReports(res.data);
        } else {
          console.error("Unexpected response:", res.data);
          setReports([]);
        }
      } catch (err) {
        console.error("Fetch reports failed:", err);
        setError(err.response?.data?.error || "Failed to fetch reports");
        setReports([]);
      } finally {
        setLoading(false);
      }
    };

    fetchReports();
  }, [user.token]);

  // ✅ Search + filter (by disposition)
  useEffect(() => {
    let data = [...reports];

    if (filterStatus !== "all") {
      data = data.filter(
        (r) => r.disposition?.toLowerCase() === filterStatus.toLowerCase()
      );
    }

    if (search.trim() !== "") {
      data = data.filter((r) =>
        r.phoneNumber.toLowerCase().includes(search.toLowerCase())
      );
    }

    setFilteredReports(data);
    setPage(1);
  }, [search, filterStatus, reports]);

  // ✅ Pagination
  const paginatedReports = filteredReports.slice(
    (page - 1) * pageSize,
    page * pageSize
  );

  // ✅ Export CSV
  const exportCSV = () => {
    const csv = [
      ["Phone Number", "Disposition", "Created At"],
      ...filteredReports.map((r) => [
        r.phoneNumber,
        r.disposition || "Unknown",
        r.createdAt ? new Date(r.createdAt).toLocaleString() : "N/A",
      ]),
    ]
      .map((row) => row.join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    saveAs(blob, `reports_${new Date().toISOString().split("T")[0]}.csv`);
  };

  // ✅ UI Rendering
  if (loading) {
    return (
      <div className="create-user-container">
        <div className="page-header">
          <button onClick={() => navigate("/")} className="back-button">
            ← Back to Dashboard
          </button>
          <h1>View Reports</h1>
        </div>
        <div className="loading">
          <p>Loading reports...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="create-user-container">
        <div className="page-header">
          <button onClick={() => navigate("/")} className="back-button">
            ← Back to Dashboard
          </button>
          <h1>View Reports</h1>
        </div>
        <div className="error-message">
          <p>{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="create-user-container">
      <div className="page-header">
        <button onClick={() => navigate("/")} className="back-button">
          ← Back to Dashboard
        </button>
        <h1>View Reports</h1>
        <p className="page-subtitle">Call reports and statistics</p>
      </div>

      {/* ✅ Filters */}
      <div className="filters">
        <input
          type="text"
          placeholder="Search by phone..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          value={filterStatus}
          onChange={(e) => setFilterStatus(e.target.value)}
        >
          <option value="all">All</option>
          <option value="answered">Answered</option>
          <option value="missed">Missed</option>
          <option value="voicemail">Voicemail</option>
        </select>
        <button onClick={exportCSV}>⬇ Export CSV</button>
      </div>

      {/* ✅ Reports Table */}
      {filteredReports.length === 0 ? (
        <div className="no-reports">
          <p>No reports found.</p>
        </div>
      ) : (
        <>
          <table className="reports-table">
            <thead>
              <tr>
                <th>Phone Number</th>
                <th>Disposition</th>
                <th>Date</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {paginatedReports.map((r) => (
                <tr key={r._id}>
                  <td>{r.phoneNumber}</td>
                  <td>
                    <span
                      className={`disposition disposition-${r.disposition?.toLowerCase()}`}
                    >
                      {r.disposition || "Unknown"}
                    </span>
                  </td>
                  <td>
                    {r.createdAt
                      ? new Date(r.createdAt).toLocaleString()
                      : "N/A"}
                  </td>
                  <td>
                    <button onClick={() => setSelectedReport(r)}>👁 View</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* ✅ Pagination */}
          <div className="pagination">
            <button
              onClick={() => setPage((p) => Math.max(p - 1, 1))}
              disabled={page === 1}
            >
              Prev
            </button>
            <span>
              Page {page} of {Math.ceil(filteredReports.length / pageSize)}
            </span>
            <button
              onClick={() =>
                setPage((p) =>
                  Math.min(p + 1, Math.ceil(filteredReports.length / pageSize))
                )
              }
              disabled={page * pageSize >= filteredReports.length}
            >
              Next
            </button>
          </div>
        </>
      )}

      {/* ✅ Report Detail Modal */}
      {selectedReport && (
        <div className="modal">
          <div className="modal-content">
            <h3>Report Details</h3>
            <p>
              <b>Phone:</b> {selectedReport.phoneNumber}
            </p>
            <p>
              <b>Disposition:</b>{" "}
              <span
                className={`disposition disposition-${selectedReport.disposition?.toLowerCase()}`}
              >
                {selectedReport.disposition || "Unknown"}
              </span>
            </p>
            <p>
              <b>Date:</b>{" "}
              {selectedReport.createdAt
                ? new Date(selectedReport.createdAt).toLocaleString()
                : "N/A"}
            </p>
            <button onClick={() => setSelectedReport(null)}>Close</button>
          </div>
        </div>
      )}
    </div>
  );
}

export default ViewReports;
