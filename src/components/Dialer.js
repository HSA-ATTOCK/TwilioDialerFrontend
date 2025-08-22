import React, { useState, useEffect, useRef } from "react";
import { Device } from "@twilio/voice-sdk";
import axios from "axios";

// Move functions above useEffect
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
    return response; // Return for callId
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
  const [licenseAgentNumber] = useState("+1234567890"); // Pre-configured
  const [autoList, setAutoList] = useState([]); // For auto dial
  const [autoIndex, setAutoIndex] = useState(0);
  const [autoPaused, setAutoPaused] = useState(false);
  const [showDispositionModal, setShowDispositionModal] = useState(false);
  const [lastCallId, setLastCallId] = useState(null);
  const timerRef = useRef(null);
  const deviceRef = useRef(null); // To track device instance for cleanup

  useEffect(() => {
    let reconnectAttempts = 0;
    const maxReconnectAttempts = 5;
    const reconnectInterval = 2000; // 2 seconds initial delay

    const initDevice = async () => {
      try {
        const res = await axios.get(
          `${process.env.REACT_APP_API_URL}/twilio/access-token`
        );
        console.log("Access token response:", res.data);
        if (!res.data.token || typeof res.data.token !== "string") {
          throw new Error("Invalid token received: must be a string");
        }
        const dev = new Device(res.data.token, {
          // Optional: Add configuration for better stability
          codecPreferences: ["opus", "pcmu"],
          maxCallSignalingTimeoutMs: 10000, // 10 seconds timeout
        });
        dev.register();

        dev.on("registered", () => {
          console.log("Device registered successfully");
          setDevice(dev);
          deviceRef.current = dev; // Store for cleanup
          reconnectAttempts = 0; // Reset on successful registration
        });

        dev.on("unregistered", () => {
          console.log("Device unregistered");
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
          console.error("Twilio Device Error:", error);
          setCallStatus("error");
          if (error.code === 31005 || error.code === 53000) {
            // Token expired or invalid
            initDevice(); // Retry with new token
          }
        });
      } catch (e) {
        console.error("Device init failed:", e.message);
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
        deviceRef.current.destroy(); // Proper cleanup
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
      <div className="modal">
        <select onChange={(e) => setDisp(e.target.value)}>
          <option value="">Select Disposition</option>
          <option value="Interested">Interested</option>
          <option value="Not Interested">Not Interested</option>
          <option value="No Answer">No Answer</option>
          <option value="Busy">Busy</option>
        </select>
        <button onClick={submit} disabled={!disp}>
          Save
        </button>
        <button onClick={onClose}>Cancel</button>
      </div>
    );
  };

  return (
    <div className="dialer">
      <input
        value={phoneNumber}
        onChange={(e) => setPhoneNumber(e.target.value)}
        placeholder="Phone Number"
      />
      <button
        onClick={() => makeCall(phoneNumber, device, setPhoneNumber)}
        disabled={!device}
      >
        Manual Call
      </button>
      {role !== "agent" && (
        <input
          type="file"
          accept=".csv"
          onChange={(e) => uploadAutoList(e.target.files[0])}
        />
      )}
      {autoList.length > 0 && (
        <>
          <button
            onClick={startAuto}
            disabled={!autoPaused && autoIndex < autoList.length}
          >
            Start Auto
          </button>
          <button onClick={pauseAuto} disabled={autoPaused}>
            Pause Auto
          </button>
        </>
      )}
      {callStatus === "connected" && (
        <>
          <div>Time: {Math.floor(elapsed / 1000)}s</div>
          <button onClick={handleMute}>{isMuted ? "Unmute" : "Mute"}</button>
          <button onClick={handleHold}>{isOnHold ? "Resume" : "Hold"}</button>
          <button onClick={addConference}>Add License Agent</button>
          <button onClick={endCall}>End Call</button>
        </>
      )}
      {showDispositionModal && (
        <DispositionModal
          callId={lastCallId}
          onClose={() => setShowDispositionModal(false)}
        />
      )}
      {autoList.length > 0 && (
        <div>
          <h3>Auto Dial List</h3>
          <ul>
            {autoList.map((item, idx) => (
              <li key={idx}>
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
