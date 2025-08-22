import React, { useState, useEffect } from "react";
import axios from "axios";

function ViewReports({ user }) {
  const [reports, setReports] = useState([]);

  useEffect(() => {
    axios
      .get(`${process.env.REACT_APP_API_URL}/dial/reports`, {
        headers: { Authorization: `Bearer ${user.token}` },
      })
      .then((res) => setReports(res.data))
      .catch((err) => console.error("Fetch reports failed:", err));
  }, [user.token]);

  return (
    <div>
      <h2>View Reports</h2>
      <ul>
        {reports.map((report) => (
          <li key={report._id}>
            {report.phoneNumber} - {report.disposition}
          </li>
        ))}
      </ul>
    </div>
  );
}

export default ViewReports;
