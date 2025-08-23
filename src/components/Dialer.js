import React, { useState, useEffect, useRef } from "react";
import { Device } from "@twilio/voice-sdk";
import axios from "axios";
import "../styles/Dialer.css";
import { useNavigate } from "react-router-dom";

// Helper function to format duration
const formatDuration = (ms) => {
  const total = Math.floor(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const hh = String(h).padStart(2, "0");
  const mm = String(m).padStart(2, "0");
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${hh}:${mm}:${ss}` : `${mm}:${ss}`;
};

const logCall = async (type, number, action, userId) => {
  try {
    const response = await axios.post(
      `${process.env.REACT_APP_API_URL}/dial/log`,
      {
        userId,
        type,
        phoneNumber: number,
        auditAction: action,
      }
    );
    return response;
  } catch (e) {
    console.error("Log call failed:", e);
  }
};

const Dialer = ({ userId, role, onDeviceReady }) => {
  const [device, setDevice] = useState(null);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [callStatus, setCallStatus] = useState("disconnected");
  const [activeCall, setActiveCall] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isOnHold, setIsOnHold] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [callStartAt, setCallStartAt] = useState(null);
  const [isReady, setIsReady] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [status, setStatus] = useState("Initializing");
  const [showKeypad, setShowKeypad] = useState(false);

  // Network quality monitoring
  const [networkQuality, setNetworkQuality] = useState({
    warnings: [],
    isGood: true,
  });

  // Auto dialer states
  const [licenseAgentNumber] = useState("+1234567890");
  const [autoList, setAutoList] = useState([]);
  const [autoIndex, setAutoIndex] = useState(0);
  const [autoPaused, setAutoPaused] = useState(true);
  const [showDispositionModal, setShowDispositionModal] = useState(false);
  const [lastCallId, setLastCallId] = useState(null);
  const [lastCallNumber, setLastCallNumber] = useState("");
  const [lastCallDuration, setLastCallDuration] = useState(0);

  const timerRef = useRef(null);
  const deviceRef = useRef(null);
  const initializedRef = useRef(false);
  const tokenRefreshTimeoutRef = useRef(null);
  const reconnectAttemptsRef = useRef(0);
  const maxReconnectAttempts = 3;
  const navigate = useNavigate();

  // Clear timer helper
  const clearTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  // Clear token refresh timeout
  const clearTokenRefreshTimeout = () => {
    if (tokenRefreshTimeoutRef.current) {
      clearTimeout(tokenRefreshTimeoutRef.current);
      tokenRefreshTimeoutRef.current = null;
    }
  };

  // Reset call states helper - IMPROVED
  const resetCallStates = () => {
    console.log("Resetting call states");
    clearTimer();
    setCallStartAt(null);
    setActiveCall(null);
    setCallStatus("disconnected");
    setElapsed(0);
    setIsMuted(false);
    setIsOnHold(false);
    setShowKeypad(false);
    setConnecting(false);
    setNetworkQuality({ warnings: [], isGood: true }); // Reset network quality

    if (isReady) {
      setStatus("Ready");
    }
  };

  // IMPROVED: Token fetching with retry logic
  const fetchTokenWithRetry = async (maxRetries = 3) => {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        console.log(`Fetching token (attempt ${attempt}/${maxRetries})`);
        const headers = { "Content-Type": "application/json" };
        const resp = await axios.get(
          `${process.env.REACT_APP_API_URL}/twilio/access-token`,
          { headers, timeout: 10000 } // Add timeout
        );

        if (!resp.data.token || typeof resp.data.token !== "string") {
          throw new Error("Invalid token received");
        }

        console.log("Token fetched successfully");
        return resp.data.token;
      } catch (error) {
        console.error(`Token fetch attempt ${attempt} failed:`, error);

        if (attempt === maxRetries) {
          throw new Error(
            `Failed to fetch token after ${maxRetries} attempts: ${error.message}`
          );
        }

        // Exponential backoff: wait 2^attempt seconds
        await new Promise((resolve) =>
          setTimeout(resolve, Math.pow(2, attempt) * 1000)
        );
      }
    }
  };

  // IMPROVED: Token refresh handler
  const refreshToken = async () => {
    try {
      console.log("Refreshing token...");
      const newToken = await fetchTokenWithRetry();

      if (deviceRef.current && newToken) {
        deviceRef.current.updateToken(newToken);
        console.log("Token refreshed successfully");
        setStatus("Token refreshed");

        // Schedule next refresh (typically 1 hour before expiry)
        scheduleTokenRefresh();
      }
    } catch (error) {
      console.error("Token refresh failed:", error);
      setStatus(`Token refresh failed: ${error.message}`);

      // Try to reinitialize device after a delay
      setTimeout(() => {
        if (reconnectAttemptsRef.current < maxReconnectAttempts) {
          reconnectAttemptsRef.current++;
          console.log(
            `Attempting to reinitialize device (attempt ${reconnectAttemptsRef.current})`
          );
          initializeDevice();
        } else {
          setStatus("Connection failed - please refresh page");
        }
      }, 5000);
    }
  };

  // Schedule token refresh
  const scheduleTokenRefresh = () => {
    clearTokenRefreshTimeout();
    // Refresh token in 50 minutes (10 minutes before expiry)
    tokenRefreshTimeoutRef.current = setTimeout(() => {
      refreshToken();
    }, 50 * 60 * 1000);
  };

  // IMPROVED: Network quality warning handler
  const handleNetworkWarning = (warningName, data) => {
    console.warn(`Network quality warning: ${warningName}`, data);

    setNetworkQuality((prev) => {
      const warnings = [...prev.warnings];
      if (!warnings.includes(warningName)) {
        warnings.push(warningName);
      }
      return {
        warnings,
        isGood: warnings.length === 0,
      };
    });

    // Update status to reflect network issues
    const warningMessages = {
      "high-packet-loss": "Network: High packet loss detected",
      "high-packets-lost-fraction": "Network: Packet loss issues",
      "high-jitter": "Network: Connection unstable",
      "low-mos": "Network: Poor call quality",
      "high-rtt": "Network: High latency detected",
    };

    if (warningMessages[warningName]) {
      setStatus(warningMessages[warningName]);
    }
  };

  // Handle network warning cleared
  const handleNetworkWarningCleared = (warningName) => {
    console.log(`Network quality warning cleared: ${warningName}`);

    setNetworkQuality((prev) => {
      const warnings = prev.warnings.filter((w) => w !== warningName);
      return {
        warnings,
        isGood: warnings.length === 0,
      };
    });

    // If all warnings are cleared, update status
    if (
      networkQuality.warnings.length === 1 &&
      networkQuality.warnings.includes(warningName)
    ) {
      if (callStatus === "connected") {
        setStatus("Connected");
      } else if (isReady) {
        setStatus("Ready");
      }
    }
  };

  // IMPROVED: Device initialization with better error handling
  const initializeDevice = async () => {
    if (initializedRef.current && deviceRef.current) {
      console.log("Device already initialized");
      return;
    }

    // Clean up any existing device first
    if (deviceRef.current) {
      try {
        console.log("Cleaning up existing device...");
        deviceRef.current.destroy();
      } catch (e) {
        console.error("Error cleaning up existing device:", e);
      }
      deviceRef.current = null;
      setDevice(null);
      // Notify parent that device is being cleaned up
      if (onDeviceReady) {
        onDeviceReady(null);
      }
    }

    setConnecting(true);
    setStatus("Connecting to Twilio...");

    try {
      const token = await fetchTokenWithRetry();

      // Create device with IMPROVED configuration
      const newDevice = new Device(token, {
        logLevel: 1,
        answerOnBridge: true,
        codecPreferences: ["opus", "pcmu"],
        maxCallSignalingTimeoutMs: 15000, // Increased timeout
        sounds: {
          disconnect: false,
          dtmf: false,
          incoming: false,
          outgoing: false,
        },
        // Additional network optimization
        allowIncomingWhileBusy: false,
        closeProtection: true,
        enableRingingState: true,
      });

      // IMPROVED: Device event handlers with better error handling
      newDevice.on("registered", () => {
        console.log("Device registered successfully");
        setIsReady(true);
        setStatus("Ready");
        setDevice(newDevice);
        deviceRef.current = newDevice;
        initializedRef.current = true;
        setConnecting(false);
        reconnectAttemptsRef.current = 0; // Reset reconnection attempts

        // ✅ IMPORTANT: Notify parent component about the device
        if (onDeviceReady) {
          onDeviceReady(newDevice);
        }

        // Schedule token refresh
        scheduleTokenRefresh();
      });

      newDevice.on("unregistered", () => {
        console.log("Device unregistered");
        setIsReady(false);
        setStatus("Offline");
        resetCallStates();
        initializedRef.current = false;

        // Notify parent that device is no longer available
        if (onDeviceReady) {
          onDeviceReady(null);
        }
      });

      newDevice.on("registering", () => {
        console.log("Device registering...");
        setStatus("Connecting...");
      });

      newDevice.on("tokenWillExpire", () => {
        console.log("Token will expire soon, refreshing...");
        setStatus("Refreshing token...");
        refreshToken();
      });

      // IMPROVED: Call event handlers with network quality monitoring
      newDevice.on("connect", (connection) => {
        console.log("Call connected:", connection);
        const startTime = Date.now();
        setCallStartAt(startTime);
        setActiveCall(connection);
        setCallStatus("connected");
        setStatus("Connected");
        setElapsed(0);
        setConnecting(false);

        // Add NETWORK QUALITY event listeners to the connection
        connection.on("warning", (warningName, data) => {
          handleNetworkWarning(warningName, data);
        });

        connection.on("warning-cleared", (warningName) => {
          handleNetworkWarningCleared(warningName);
        });

        // Standard connection event listeners
        connection.on("disconnect", () => {
          console.log("Connection disconnect event fired");
          resetCallStates();
        });

        connection.on("cancel", () => {
          console.log("Connection cancel event fired");
          resetCallStates();
        });

        connection.on("reject", () => {
          console.log("Connection reject event fired");
          resetCallStates();
        });

        connection.on("error", (error) => {
          console.error("Connection error:", error);
          resetCallStates();
          setStatus(`Call error: ${error.message || error.code}`);
        });

        // Start timer
        timerRef.current = setInterval(() => {
          setElapsed(Date.now() - startTime);
        }, 100);

        // Log call start
        const callNumber = connection.parameters?.To || phoneNumber;
        setLastCallNumber(callNumber);
        logCall("manual", callNumber, "start", userId).then((response) => {
          if (response?.data?.callId) {
            setLastCallId(response.data.callId);
          }
        });
      });

      // Handle outgoing call ringing - IMPROVED
      newDevice.on("outgoing", (connection) => {
        console.log("Outgoing call ringing:", connection);
        setCallStatus("ringing");
        setStatus("Ringing...");
        setActiveCall(connection);
        setConnecting(false);

        // Add network quality listeners to outgoing calls too
        connection.on("warning", (warningName, data) => {
          handleNetworkWarning(warningName, data);
        });

        connection.on("warning-cleared", (warningName) => {
          handleNetworkWarningCleared(warningName);
        });

        connection.on("disconnect", () => {
          console.log("Outgoing connection disconnect event fired");
          resetCallStates();
        });

        connection.on("cancel", () => {
          console.log("Outgoing connection cancel event fired");
          resetCallStates();
        });

        connection.on("error", (error) => {
          console.error("Outgoing connection error:", error);
          resetCallStates();
        });
      });

      // IMPROVED: Disconnect handler
      newDevice.on("disconnect", (connection) => {
        console.log("Call disconnected:", connection);
        const endedAt = Date.now();
        const started = callStartAt;
        const durMs = started ? endedAt - started : 0;

        setLastCallDuration(durMs);
        resetCallStates();

        const formattedDuration = formatDuration(durMs);
        setStatus(
          durMs > 1000 ? `Call Ended (${formattedDuration})` : "Call Ended"
        );

        if (durMs > 1000) {
          setShowDispositionModal(true);
        } else {
          setTimeout(() => {
            continueAutoDialing();
          }, 1000);
        }
      });

      // IMPROVED: Error handler with better error categorization
      newDevice.on("error", (error) => {
        console.error("Device/Call error:", error);
        resetCallStates();

        // Enhanced error handling
        const errorMessages = {
          31003: "Call Failed - Invalid Number",
          31008: "Call Failed - No Answer",
          31005: "Call Failed - Network Error",
          31204: "Call Failed - Rejected",
          31000: "Call Failed - Authorization Error",
          31001: "Call Failed - Invalid Token",
          31002: "Call Failed - Connection Error",
          31009: "Call Failed - Timeout",
          53000: "Call Failed - Service Unavailable",
          53001: "Call Failed - Account Suspended",
          53002: "Call Failed - Trial Account Limit",
        };

        const errorMessage =
          errorMessages[error.code] ||
          `Call Failed: ${error.message || error.code}`;
        setStatus(errorMessage);

        // Handle specific errors
        if (error.code === 31001 || error.code === 31000) {
          // Token or auth errors - try to refresh
          console.log("Auth error detected, attempting token refresh");
          setTimeout(() => refreshToken(), 2000);
        } else {
          // Other errors - continue auto dialing after delay
          setTimeout(() => {
            continueAutoDialing();
          }, 3000);
        }
      });

      newDevice.on("incoming", (connection) => {
        console.log("Incoming call:", connection);
        setStatus(`Incoming from ${connection.parameters.From}`);
      });

      // Register the device
      console.log("Registering device...");
      await newDevice.register();
    } catch (error) {
      console.error("Failed to initialize device:", error);
      setIsReady(false);
      setStatus(`Error: ${error.message}`);
      setCallStatus("disconnected");
      setConnecting(false);
      initializedRef.current = false;

      // Notify parent about initialization failure
      if (onDeviceReady) {
        onDeviceReady(null);
      }

      // Retry logic for initialization
      if (reconnectAttemptsRef.current < maxReconnectAttempts) {
        reconnectAttemptsRef.current++;
        console.log(
          `Retrying device initialization (attempt ${reconnectAttemptsRef.current})`
        );
        setTimeout(() => {
          initializeDevice();
        }, 5000 * reconnectAttemptsRef.current); // Increasing delay
      }
    }
  };

  // MODIFIED: Cleanup effect to notify parent
  useEffect(() => {
    if (!userId) {
      console.log("No userId provided, skipping device initialization");
      return;
    }

    initializeDevice();

    return () => {
      console.log("Cleaning up device...");
      clearTimer();
      clearTokenRefreshTimeout();

      if (deviceRef.current) {
        try {
          deviceRef.current.destroy();
        } catch (e) {
          console.error("Error destroying device:", e);
        }
        deviceRef.current = null;
      }

      // Notify parent that device is being cleaned up
      if (onDeviceReady) {
        onDeviceReady(null);
      }

      initializedRef.current = false;
      reconnectAttemptsRef.current = 0;
    };
  }, [userId]);

  // IMPROVED: State validation effect
  useEffect(() => {
    if (callStatus === "disconnected" && (activeCall || connecting)) {
      console.log("Cleaning up stale call references");
      setActiveCall(null);
      setConnecting(false);
    }
  }, [callStatus, activeCall, connecting]);

  // IMPROVED: Stale connection cleanup
  useEffect(() => {
    if (!activeCall) return;

    const stateValidator = setInterval(() => {
      try {
        if (
          activeCall &&
          activeCall.status &&
          activeCall.status() === "closed"
        ) {
          console.log("Found stale closed connection, cleaning up");
          resetCallStates();
        }
      } catch (error) {
        // Connection object might be invalid
        console.log("Connection object invalid, cleaning up");
        resetCallStates();
      }
    }, 5000);

    return () => clearInterval(stateValidator);
  }, [activeCall]);

  // Continue auto dialing helper
  const continueAutoDialing = () => {
    if (!autoPaused && autoList.length > 0 && autoIndex < autoList.length - 1) {
      setAutoIndex((prev) => prev + 1);
      setTimeout(() => {
        const nextNumber = autoList[autoIndex + 1]?.phoneNumber;
        if (nextNumber) {
          makeCall(nextNumber);
        }
      }, 2000);
    }
  };

  // IMPROVED: Make call function with better validation
  const makeCall = async (num = phoneNumber) => {
    if (!device || !isReady) {
      console.log("Device not ready:", {
        device: !!device,
        isReady,
        deviceState: device?.state,
      });
      setStatus("Device not ready for calls");
      return;
    }

    if (!num?.trim()) {
      console.log("No phone number provided");
      setStatus("No phone number provided");
      return;
    }

    // Enhanced phone number validation
    const cleanNumber = num.trim();
    if (!/^\+?[\d\s\-\(\)]+$/.test(cleanNumber)) {
      console.log("Invalid phone number format");
      setStatus("Invalid phone number format");
      return;
    }

    // Force reset any stale states before making new call
    if (callStatus !== "disconnected") {
      console.log("Cleaning up previous call state before new call");
      resetCallStates();
      await new Promise((resolve) => setTimeout(resolve, 500));
    }

    try {
      console.log("Making call to:", cleanNumber);
      setPhoneNumber(cleanNumber);
      setStatus("Dialing...");
      setCallStatus("dialing");
      setConnecting(true);

      const connection = await device.connect({
        params: { To: cleanNumber },
      });

      console.log("Call initiated:", connection);
    } catch (error) {
      console.error("Call failed:", error);
      setStatus(`Call failed: ${error.message}`);
      resetCallStates();
    }
  };

  // Rest of the component methods remain the same...
  const handleMute = () => {
    if (!activeCall) return;
    try {
      const nextMuted = !isMuted;
      console.log("Toggling mute:", nextMuted);
      activeCall.mute(nextMuted);
      setIsMuted(nextMuted);
    } catch (e) {
      console.error("Mute toggle failed:", e);
    }
  };

  const handleHold = async () => {
    if (!activeCall) return;
    try {
      await axios.post(`${process.env.REACT_APP_API_URL}/twilio/hold`, {
        callSid: activeCall.parameters.CallSid,
      });
      setIsOnHold(!isOnHold);
    } catch (e) {
      console.error("Hold failed:", e);
    }
  };

  const sendDTMF = (digit) => {
    if (!activeCall) return;
    try {
      console.log("Sending DTMF:", digit);
      activeCall.sendDigits(digit);
    } catch (e) {
      console.error("DTMF failed:", e);
    }
  };

  const addConference = async () => {
    if (!activeCall) return;
    try {
      await axios.post(`${process.env.REACT_APP_API_URL}/twilio/conference`, {
        callSid: activeCall.parameters.CallSid,
        licenseAgentNumber,
      });
    } catch (e) {
      console.error("Conference failed:", e);
    }
  };

  // IMPROVED: End call function
  const endCall = () => {
    console.log("Manual end call triggered", {
      activeCall: !!activeCall,
      callStatus,
      device: !!device,
    });

    let disconnectPerformed = false;
    if (activeCall) {
      try {
        console.log("Disconnecting active call");
        activeCall.disconnect();
        disconnectPerformed = true;
      } catch (error) {
        console.error("Error disconnecting call:", error);
        if (device) {
          console.log("Falling back to device.disconnectAll()");
          device.disconnectAll();
          disconnectPerformed = true;
        }
      }
    } else if (device) {
      console.log("No active call found, force disconnecting all");
      device.disconnectAll();
      disconnectPerformed = true;
    }

    if (disconnectPerformed) {
      const callNumber = activeCall?.parameters?.To || phoneNumber;
      logCall("manual", callNumber, "end", userId).then(() => {
        // Delay to allow disconnect to propagate
        setTimeout(resetCallStates, 500);
      });
    } else {
      console.warn("No disconnect action taken, resetting states anyway");
      resetCallStates();
    }
  };

  // Auto dialer functions - remain the same
  const uploadAutoList = async (file) => {
    if (!file) return;
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("adminId", userId);
      const res = await axios.post(
        `${process.env.REACT_APP_API_URL}/dial/upload-list`,
        formData
      );
      const listRes = await axios.get(
        `${process.env.REACT_APP_API_URL}/dial/list/${res.data.listId}`
      );
      setAutoList(listRes.data.numbers || []);
      setAutoIndex(0);
      setAutoPaused(true);
    } catch (e) {
      console.error("Upload failed:", e);
      setStatus("Failed to upload auto dial list");
    }
  };

  const startAuto = () => {
    if (autoList.length === 0) {
      setStatus("Please upload a call list first");
      return;
    }
    if (callStatus !== "disconnected") {
      setStatus("Please end current call before starting auto dialer");
      return;
    }

    setAutoPaused(false);
    if (autoList.length > autoIndex) {
      makeCall(autoList[autoIndex].phoneNumber);
    }
  };

  const pauseAuto = () => {
    setAutoPaused(true);
  };

  // Keypad digits
  const keypadDigits = [
    "1",
    "2",
    "3",
    "4",
    "5",
    "6",
    "7",
    "8",
    "9",
    "*",
    "0",
    "#",
  ];

  // Disposition Modal Component
  const DispositionModal = ({ callId, onClose }) => {
    const [disp, setDisp] = useState("");
    const [saving, setSaving] = useState(false);

    const submit = async () => {
      setSaving(true);
      try {
        if (callId) {
          await axios.post(
            `${process.env.REACT_APP_API_URL}/dial/disposition`,
            { callId, disposition: disp }
          );
        }
        onClose();
        setTimeout(() => continueAutoDialing(), 1000);
      } catch (e) {
        console.error("Disposition save failed:", e);
        onClose();
        setTimeout(() => continueAutoDialing(), 1000);
      } finally {
        setSaving(false);
      }
    };

    const skip = () => {
      onClose();
      setTimeout(() => continueAutoDialing(), 1000);
    };

    return (
      <div className="modal-overlay">
        <div className="modal">
          <h3>Call Disposition</h3>
          <div className="call-info-modal">
            <p>
              <strong>Number:</strong> {lastCallNumber}
            </p>
            <p>
              <strong>Duration:</strong> {formatDuration(lastCallDuration)}
            </p>
          </div>
          <select
            className="modal-select"
            value={disp}
            onChange={(e) => setDisp(e.target.value)}
            disabled={saving}
          >
            <option value="">Select Disposition</option>
            <option value="Interested">Interested</option>
            <option value="Not Interested">Not Interested</option>
            <option value="No Answer">No Answer</option>
            <option value="Busy">Busy</option>
            <option value="Callback">Callback Requested</option>
            <option value="Voicemail">Voicemail</option>
          </select>
          <div className="modal-actions">
            <button
              onClick={submit}
              disabled={!disp || saving}
              className="btn btn-primary"
            >
              {saving ? "Saving..." : "Save"}
            </button>
            <button
              onClick={skip}
              className="btn btn-secondary"
              disabled={saving}
            >
              Skip
            </button>
          </div>
        </div>
      </div>
    );
  };

  const showCallControls =
    callStatus === "connected" ||
    callStatus === "ringing" ||
    callStatus === "dialing";

  return (
    <div className="dialer">
      <div className="page-header">
        <button onClick={() => navigate("/")} className="back-button">
          ← Back to Dashboard
        </button>
        <h1>Dialer</h1>
        <div
          className={`status-pill ${
            callStatus === "connected"
              ? "status-connected"
              : callStatus === "ringing"
              ? "status-ringing"
              : callStatus === "dialing"
              ? "status-dialing"
              : "status-idle"
          }`}
        >
          {status}
        </div>

        {/* IMPROVED: Network Quality Indicator */}
        {isReady && (
          <div
            className={`network-quality-indicator ${
              networkQuality.isGood ? "good" : "poor"
            }`}
          >
            {networkQuality.isGood ? "📶" : "⚠️"}
            {networkQuality.warnings.length > 0 && (
              <span className="warning-count">
                {networkQuality.warnings.length}
              </span>
            )}
          </div>
        )}
      </div>

      {/* IMPROVED: Network Quality Warnings Display */}
      {networkQuality.warnings.length > 0 && (
        <div className="network-warnings">
          <h4>⚠️ Network Issues Detected:</h4>
          <ul>
            {networkQuality.warnings.map((warning) => (
              <li key={warning}>
                {warning
                  .replace(/-/g, " ")
                  .replace(/\b\w/g, (l) => l.toUpperCase())}
              </li>
            ))}
          </ul>
          <p>
            <small>
              These issues may affect call quality. Check your internet
              connection.
            </small>
          </p>
        </div>
      )}

      {/* Device Initialization */}
      {!initializedRef.current && connecting ? (
        <div className="initialization-card">
          <h3>Twilio Device Status</h3>
          <p>Status: {status}</p>
          {reconnectAttemptsRef.current > 0 && (
            <p>
              Reconnection attempt: {reconnectAttemptsRef.current}/
              {maxReconnectAttempts}
            </p>
          )}
          <div className="loading-spinner">Connecting...</div>
        </div>
      ) : (
        <>
          {/* Manual Dialing */}
          <div className="dialer-inputs">
            <input
              className="input"
              type="tel"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value)}
              placeholder="Enter phone number (e.g., +1234567890)"
              disabled={showCallControls}
            />
            <button
              className="btn btn-primary"
              onClick={() => makeCall(phoneNumber)}
              disabled={
                !device || !isReady || !phoneNumber.trim() || showCallControls
              }
            >
              Call
            </button>
          </div>

          {/* Call Controls - same as before */}
          {showCallControls && (
            <div className="call-controls">
              <div className="call-info">
                <div className="call-target">
                  {lastCallNumber || activeCall?.parameters?.To || phoneNumber}
                </div>
                <div className="call-status">
                  {callStatus === "dialing"
                    ? "Dialing..."
                    : callStatus === "ringing"
                    ? "Ringing..."
                    : callStatus === "connected"
                    ? "Connected"
                    : "In Call"}
                </div>
                {callStatus === "connected" && (
                  <div className="call-timer">{formatDuration(elapsed)}</div>
                )}
              </div>

              <div className="control-buttons">
                {callStatus === "connected" && (
                  <>
                    <button
                      className={`btn ${
                        isMuted ? "btn-warning" : "btn-secondary"
                      }`}
                      onClick={handleMute}
                    >
                      {isMuted ? "Unmute" : "Mute"}
                    </button>
                    <button
                      className={`btn ${
                        isOnHold ? "btn-warning" : "btn-secondary"
                      }`}
                      onClick={handleHold}
                    >
                      {isOnHold ? "Resume" : "Hold"}
                    </button>
                    <button
                      className={`btn ${
                        showKeypad ? "btn-info" : "btn-secondary"
                      }`}
                      onClick={() => setShowKeypad(!showKeypad)}
                    >
                      {showKeypad ? "Hide Keypad" : "Keypad"}
                    </button>
                    <button className="btn btn-info" onClick={addConference}>
                      Add Agent
                    </button>
                  </>
                )}

                <button
                  className="btn btn-danger"
                  onClick={endCall}
                  style={{ minWidth: "100px" }}
                >
                  {callStatus === "ringing" || callStatus === "dialing"
                    ? "Cancel"
                    : "End Call"}
                </button>
              </div>

              {/* DTMF Keypad */}
              {callStatus === "connected" && showKeypad && (
                <div className="keypad">
                  {keypadDigits.map((digit) => (
                    <button
                      key={digit}
                      className="keypad-btn"
                      onClick={() => sendDTMF(digit)}
                    >
                      {digit}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Auto Dialer Section */}
          {role !== "agent" && (
            <div className="auto-dialer-section">
              <h3>Auto Dialer</h3>
              <input
                type="file"
                accept=".csv"
                className="file-input"
                onChange={(e) => uploadAutoList(e.target.files[0])}
                disabled={showCallControls}
              />

              {autoList.length > 0 && (
                <div className="auto-controls">
                  <button
                    className="btn btn-success"
                    onClick={startAuto}
                    disabled={!autoPaused || showCallControls}
                  >
                    Start Auto Dial
                  </button>
                  <button
                    className="btn btn-warning"
                    onClick={pauseAuto}
                    disabled={autoPaused}
                  >
                    Pause Auto Dial
                  </button>
                  <div className="auto-status">
                    Progress: {autoIndex + 1} / {autoList.length}
                    {!autoPaused && " (Running)"}
                    {autoPaused && " (Paused)"}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Auto List Display */}
          {autoList.length > 0 && (
            <div className="auto-list">
              <h4>Auto Dial List</h4>
              <div className="list-container">
                {autoList.slice(0, 10).map((item, idx) => (
                  <div
                    key={idx}
                    className={`list-item ${
                      idx === autoIndex
                        ? "current"
                        : idx < autoIndex
                        ? "completed"
                        : ""
                    }`}
                  >
                    {item.phoneNumber}
                    {idx === autoIndex && (
                      <span className="current-indicator">(Current)</span>
                    )}
                    {idx < autoIndex && (
                      <span className="completed-indicator">✓</span>
                    )}
                  </div>
                ))}
                {autoList.length > 10 && (
                  <div className="list-more">
                    ... and {autoList.length - 10} more
                  </div>
                )}
              </div>
            </div>
          )}
        </>
      )}

      {/* Disposition Modal */}
      {showDispositionModal && (
        <DispositionModal
          callId={lastCallId}
          onClose={() => setShowDispositionModal(false)}
        />
      )}
    </div>
  );
};

export default Dialer;
