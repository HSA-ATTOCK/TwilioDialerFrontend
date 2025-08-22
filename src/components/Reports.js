import React, { useState, useEffect } from "react";
import axios from "axios";

const Reports = () => {
  const [logs, setLogs] = useState([]);

  const BASE_URL = process.env.REACT_APP_API_URL;

  useEffect(() => {
    axios.get(`${BASE_URL}/dial/reports`).then((res) => setLogs(res.data));
  }, [BASE_URL]);

  const exportCSV = () => {
    window.location.href = `${BASE_URL}/dial/export-csv`;
  };

  return (
    <div>
      <table>
        <thead>
          <tr>
            <th>Number</th>
            <th>Duration</th>
            <th>Disposition</th>
          </tr>
        </thead>
        <tbody>
          {logs.map((log) => (
            <tr key={log._id}>
              <td>{log.phoneNumber}</td>
              <td>{log.duration}</td>
              <td>{log.disposition}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <button onClick={exportCSV}>Export CSV</button>
    </div>
  );
};

export default Reports;
