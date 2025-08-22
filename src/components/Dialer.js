import React, { useState, useEffect, useRef } from "react";
import { Device } from "@twilio/voice-sdk";
import axios from "axios";
import "../styles/Dialer.css";
import { useNavigate } from "react-router-dom";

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

const makeCall = async (num, device, setPhoneNumber) => {
  if (!device || device.status !== "registered") return;
  try {
    setPhoneNumber(num);
    await device.connect({ params: { To: num } });
  } catch (e) {
    console.error("Call failed:", e);
  }
};

const Dialer = ({ userId, role }) => {
  const [device, setDevice] = useState(null);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [callStatus, setCallStatus] = useState("disconnected");
  const [activeCall, setActiveCall] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isOnHold, setIsOnHold] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [licenseAgentNumber] = useState("+1234567890");
  const [autoList, setAutoList] = useState([]);
  const [autoIndex, setAutoIndex] = useState(0);
  const [autoPaused, setAutoPaused] = useState(false);
  const [showDispositionModal, setShowDispositionModal] = useState(false);
  const [lastCallId, setLastCallId] = useState(null);
  const timerRef = useRef(null);
  const deviceRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    let reconnectAttempts = 0;
    const maxReconnectAttempts = 5;
    const reconnectInterval = 2000;

    const initDevice = async () => {
      try {
        const res = await axios.get(
          `${process.env.REACT_APP_API_URL}/twilio/access-token`
        );
        if (!res.data.token || typeof res.data.token !== "string") {
          throw new Error("Invalid token received");
        }
        const dev = new Device(res.data.token, {
          codecPreferences: ["opus", "pcmu"],
          maxCallSignalingTimeoutMs: 10000,
        });
        dev.register();

        dev.on("registered", () => {
          setDevice(dev);
          deviceRef.current = dev;
          reconnectAttempts = 0;
        });

        dev.on("unregistered", () => {
          setDevice(null);
          if (reconnectAttempts < maxReconnectAttempts) {
            const timeout = reconnectInterval * Math.pow(2, reconnectAttempts);
            reconnectAttempts++;
            setTimeout(initDevice, timeout);
          }
        });

        dev.on("connect", (connection) => {
          setActiveCall(connection);
          setCallStatus("connected");
          const start = Date.now();
          timerRef.current = setInterval(
            () => setElapsed(Date.now() - start),
            1000
          );
          logCall("manual", connection.parameters.To, "start", userId).then(
            (response) => {
              setLastCallId(response?.data?.callId);
            }
          );
        });

        dev.on("disconnect", () => {
          clearInterval(timerRef.current);
          setCallStatus("disconnected");
          setElapsed(0);
          setActiveCall(null);
          setShowDispositionModal(true);
          if (!autoPaused && autoList.length > autoIndex + 1) {
            setAutoIndex((prev) => prev + 1);
            makeCall(autoList[autoIndex + 1].phoneNumber, dev, setPhoneNumber);
          }
        });

        dev.on("error", (error) => {
          setCallStatus("error");
          if (error.code === 31005 || error.code === 53000) {
            initDevice();
          }
        });
      } catch (e) {
        if (reconnectAttempts < maxReconnectAttempts) {
          const timeout = reconnectInterval * Math.pow(2, reconnectAttempts);
          reconnectAttempts++;
          setTimeout(initDevice, timeout);
        }
      }
    };

    initDevice();

    return () => {
      if (deviceRef.current) {
        deviceRef.current.destroy();
        deviceRef.current = null;
      }
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [autoIndex, autoList, autoPaused, userId]);

  const handleMute = () => {
    if (activeCall) {
      activeCall.mute(!isMuted);
      setIsMuted(!isMuted);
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

  const endCall = () => {
    if (activeCall) {
      activeCall.disconnect();
      setShowDispositionModal(true);
    }
  };

  const uploadAutoList = async (file) => {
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
      setAutoList(listRes.data.numbers);
    } catch (e) {
      console.error("Upload failed:", e);
    }
  };

  const startAuto = () => {
    setAutoPaused(false);
    if (autoList.length > autoIndex) {
      makeCall(autoList[autoIndex].phoneNumber, device, setPhoneNumber);
    }
  };

  const pauseAuto = () => setAutoPaused(true);

  const DispositionModal = ({ callId, onClose }) => {
    const [disp, setDisp] = useState("");
    const submit = async () => {
      try {
        await axios.post(`${process.env.REACT_APP_API_URL}/dial/disposition`, {
          callId,
          disposition: disp,
        });
        onClose();
      } catch (e) {
        console.error("Disposition save failed:", e);
      }
    };

    return (
      <div className="modal-overlay">
        <div className="modal">
          <h3>Disposition</h3>
          <select
            className="modal-select"
            onChange={(e) => setDisp(e.target.value)}
          >
            <option value="">Select Disposition</option>
            <option value="Interested">Interested</option>
            <option value="Not Interested">Not Interested</option>
            <option value="No Answer">No Answer</option>
            <option value="Busy">Busy</option>
          </select>
          <div className="modal-actions">
            <button
              onClick={submit}
              disabled={!disp}
              className="btn btn-primary"
            >
              Save
            </button>
            <button onClick={onClose} className="btn btn-secondary">
              Cancel
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="dialer">
      <div className="page-header">
        <button onClick={() => navigate("/")} className="back-button">
          ← Back to Dashboard
        </button>
        <h1>Dialer</h1>
      </div>

      <div className="dialer-inputs">
        <input
          className="input"
          value={phoneNumber}
          onChange={(e) => setPhoneNumber(e.target.value)}
          placeholder="Phone Number"
        />
        <button
          className="btn btn-primary"
          onClick={() => makeCall(phoneNumber, device, setPhoneNumber)}
          disabled={!device}
        >
          Manual Call
        </button>
      </div>

      {role !== "agent" && (
        <input
          type="file"
          accept=".csv"
          className="file-input"
          onChange={(e) => uploadAutoList(e.target.files[0])}
        />
      )}

      {autoList.length > 0 && (
        <div className="auto-controls">
          <button
            className="btn btn-primary"
            onClick={startAuto}
            disabled={!autoPaused && autoIndex < autoList.length}
          >
            Start Auto
          </button>
          <button
            className="btn btn-secondary"
            onClick={pauseAuto}
            disabled={autoPaused}
          >
            Pause Auto
          </button>
        </div>
      )}

      {callStatus === "connected" && (
        <div className="call-controls">
          <div className="timer">Time: {Math.floor(elapsed / 1000)}s</div>
          <button className="btn" onClick={handleMute}>
            {isMuted ? "Unmute" : "Mute"}
          </button>
          <button className="btn" onClick={handleHold}>
            {isOnHold ? "Resume" : "Hold"}
          </button>
          <button className="btn" onClick={addConference}>
            Add License Agent
          </button>
          <button className="btn btn-danger" onClick={endCall}>
            End Call
          </button>
        </div>
      )}

      {showDispositionModal && (
        <DispositionModal
          callId={lastCallId}
          onClose={() => setShowDispositionModal(false)}
        />
      )}

      {autoList.length > 0 && (
        <div className="auto-list">
          <h3>Auto Dial List</h3>
          <ul>
            {autoList.map((item, idx) => (
              <li key={idx} className={idx === autoIndex ? "current" : ""}>
                {item.phoneNumber} {idx === autoIndex ? "(Current)" : ""}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default Dialer;
