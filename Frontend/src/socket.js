import { io } from "socket.io-client";

export const API_URL = import.meta.env.VITE_API_URL || "http://localhost:3000";

const socket = io(API_URL, {
    autoConnect: false,
    auth: (cb) => {
        cb({
            token: localStorage.getItem("token")
        });
    }
});

socket.on("connect", () => {
    console.log("Connected to server:", socket.id);
});

socket.on("connect_error", (err) => {
    console.log("Socket connection error:", err.message);
});

socket.on("receive-message", (message) => {
    console.log("Received message:", message);
});

/** Becomes a member over HTTP, then subscribes this connection to the room's events. */
export async function joinRoom(roomId) {
    const response = await fetch(`${API_URL}/api/room/join`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${localStorage.getItem("token")}`
        },
        body: JSON.stringify({ roomId })
    });
    if (!response.ok) {
        const { message } = await response.json();
        throw new Error(message);
    }
    if (!socket.connected) {
        socket.connect();
    }
    const reply = await socket.timeout(10000).emitWithAck("join-room", roomId);
    if (!reply.ok) {
        throw new Error(reply.error);
    }
}

export async function leaveRoom(roomId) {
    await fetch(`${API_URL}/api/room/leave`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${localStorage.getItem("token")}`
        },
        body: JSON.stringify({ roomId })
    });
}

export function sendMessage(roomId, message) {
    console.log("Sending message:", roomId, message);

    socket.emit("send-message", {
        roomId,
        message
    });
}
export function codeChange(roomId, code) {
    console.log("Sending code:", roomId, code);
    socket.emit("code-change", {
        roomId,
        code
    });
}

export default socket;