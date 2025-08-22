import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import "../styles/UploadNumbers.css";

const UploadNumbers = ({ user }) => {
  const [file, setFile] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [numbers, setNumbers] = useState([]);

  const navigate = useNavigate();
  const BASE_URL = process.env.REACT_APP_API_URL;

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    setFile(selectedFile);
    setMessage("");
    setNumbers([]);

    if (selectedFile) {
      const reader = new FileReader();
      reader.onload = (event) => {
        try {
          const text = event.target.result;
          let extractedNumbers = [];

          if (selectedFile.name.endsWith(".csv")) {
            // Parse CSV
            const lines = text.split("\n");
            lines.forEach((line, index) => {
              if (line.trim()) {
                // Look for phone numbers in the line (assuming they might be in different columns)
                const columns = line.split(",");
                columns.forEach((col) => {
                  const cleaned = col.replace(/[^0-9]/g, "");
                  if (cleaned.length >= 10 && cleaned.length <= 15) {
                    extractedNumbers.push(cleaned);
                  }
                });
              }
            });
          } else {
            // For text files, extract numbers line by line
            const lines = text.split("\n");
            lines.forEach((line) => {
              const cleaned = line.replace(/[^0-9]/g, "");
              if (cleaned.length >= 10 && cleaned.length <= 15) {
                extractedNumbers.push(cleaned);
              }
            });
          }

          // Remove duplicates
          extractedNumbers = [...new Set(extractedNumbers)];
          setNumbers(extractedNumbers);
          setMessage(
            `Found ${extractedNumbers.length} phone numbers in the file.`
          );
        } catch (error) {
          setMessage("Error reading file. Please check the format.");
        }
      };
      reader.readAsText(selectedFile);
    }
  };

  const handleUpload = async () => {
    if (!file || numbers.length === 0) {
      setMessage("Please select a valid file with phone numbers.");
      return;
    }

    try {
      setUploading(true);

      const response = await axios.post(
        `${BASE_URL}/dial/upload-numbers`,
        {
          numbers: numbers,
          fileName: file.name,
        },
        {
          headers: { Authorization: `Bearer ${user.token}` },
        }
      );

      setMessage(`Successfully uploaded ${numbers.length} numbers!`);
      setFile(null);
      setNumbers([]);
      // Reset file input
      document.getElementById("numberFile").value = "";
    } catch (error) {
      console.error("Upload error:", error);
      setMessage(error.response?.data?.message || "Failed to upload numbers.");
    } finally {
      setUploading(false);
    }
  };

  if (!user || user.role !== "owner") {
    return (
      <div className="upload-numbers-container">
        <div className="page-header">
          <button onClick={() => navigate("/")} className="back-button">
            ← Back to Dashboard
          </button>
          <h1>Access Denied</h1>
        </div>
        <div className="error-message">
          <p>Only owners can upload automated dialing numbers.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="upload-numbers-container">
      <div className="page-header">
        <button onClick={() => navigate("/")} className="back-button">
          ← Back to Dashboard
        </button>
        <h1>Upload Automated Dialing Numbers</h1>
        <p className="page-subtitle">
          Upload a CSV or text file containing phone numbers for automated
          dialing.
        </p>
      </div>

      <div className="upload-section">
        <div className="file-input-section">
          <label htmlFor="numberFile" className="file-label">
            Choose File (.csv or .txt)
          </label>
          <input
            id="numberFile"
            type="file"
            accept=".csv,.txt"
            onChange={handleFileChange}
            className="file-input"
          />
          {file && (
            <div className="file-info">
              <p>
                <strong>Selected:</strong> {file.name}
              </p>
              <p>
                <strong>Size:</strong> {(file.size / 1024).toFixed(2)} KB
              </p>
            </div>
          )}
        </div>

        {numbers.length > 0 && (
          <div className="preview-section">
            <h3>Preview ({numbers.length} numbers found)</h3>
            <div className="numbers-preview">
              {numbers.slice(0, 10).map((number, index) => (
                <span key={index} className="number-item">
                  {number}
                </span>
              ))}
              {numbers.length > 10 && (
                <span className="more-numbers">
                  ... and {numbers.length - 10} more
                </span>
              )}
            </div>
          </div>
        )}

        {message && (
          <div
            className={`message ${
              message.includes("Successfully") ? "success" : "error"
            }`}
          >
            {message}
          </div>
        )}

        <div className="upload-actions">
          <button
            onClick={handleUpload}
            disabled={!file || numbers.length === 0 || uploading}
            className="upload-btn"
          >
            {uploading ? "Uploading..." : "Upload Numbers"}
          </button>

          {file && (
            <button
              onClick={() => {
                setFile(null);
                setNumbers([]);
                setMessage("");
                document.getElementById("numberFile").value = "";
              }}
              className="clear-btn"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      <div className="upload-instructions">
        <h3>File Format Instructions</h3>
        <div className="instructions-grid">
          <div className="instruction-item">
            <h4>CSV Format</h4>
            <p>
              Phone numbers can be in any column. The system will automatically
              detect and extract valid phone numbers.
            </p>
            <div className="example">
              <strong>Example:</strong>
              <br />
              Name,Phone,City
              <br />
              John,1234567890,NYC
              <br />
              Jane,9876543210,LA
            </div>
          </div>

          <div className="instruction-item">
            <h4>Text Format</h4>
            <p>
              One phone number per line. Numbers can include formatting
              characters which will be automatically removed.
            </p>
            <div className="example">
              <strong>Example:</strong>
              <br />
              (123) 456-7890
              <br />
              987-654-3210
              <br />
              1234567890
            </div>
          </div>
        </div>

        <div className="format-notes">
          <h4>Notes:</h4>
          <ul>
            <li>Phone numbers should be 10-15 digits long</li>
            <li>
              Formatting characters like (), -, and spaces will be removed
              automatically
            </li>
            <li>Duplicate numbers will be automatically removed</li>
            <li>Invalid numbers will be filtered out</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default UploadNumbers;
