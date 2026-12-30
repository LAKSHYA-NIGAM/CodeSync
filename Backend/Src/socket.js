const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const userModel = require("./models/user.model");
const roomModel = require("./models/room.model");
const { validateRoomId } = require("./validators/room.validator");
const { userChannel } = require("./utils/channels");

const refuse = (error) => ({ ok: false, error });

async function authenticate(socket, next) {
    const token = socket.handshake.auth.token;
    if (!token) {
        return next(new Error("Authentication token required"));
    }
    try {
        const { userId } = jwt.verify(token, process.env.JWT_SECRET);
        const user = await userModel.findById(userId);
        if (!user) {
            return next(new Error("User not found"));
        }
        socket.user = user;
        next();
    } catch (error) {
        next(new Error("Invalid or expired token"));
    }
}

/** Registers a handler whose return value answers the client. A failure never escapes and stops the server. */
function handle(socket, event, action) {
    socket.on(event, async (...args) => {
        const reply = typeof args.at(-1) === "function" ? args.pop() : () => {};
        try {
            reply(await action(args[0]));
        } catch (error) {
            console.error(`[CodeSync] ${event} failed:`, error);
            reply(refuse("Internal server error"));
        }
    });
}

/** Sends one text field of the payload to the rest of the room, if this socket has joined it. */
function relay(socket, payload, field, event, shape) {
    const { roomId, [field]: text } = payload || {};
    if (!validateRoomId(roomId) || typeof text !== "string") {
        return refuse(`roomId and ${field} are required`);
    }
    if (!socket.rooms.has(roomId)) {
        return refuse("Join the room first");
    }
    socket.to(roomId).emit(event, shape(text));
    return { ok: true };
}

function attachSockets(httpServer, app) {
    const io = new Server(httpServer, { cors: { origin: "*" } });
    app.set("io", io);
    io.use(authenticate);

    io.on("connection", (socket) => {
        socket.join(userChannel(socket.user._id));

        handle(socket, "join-room", async (roomId) => {
            if (!validateRoomId(roomId)) {
                return refuse("Valid roomId is required");
            }
            const isMember = await roomModel.exists({ roomId, members: socket.user._id });
            if (!isMember) {
                return refuse("You are not a member of this room");
            }
            await socket.join(roomId);
            return { ok: true };
        });

        handle(socket, "send-message", (payload) =>
            relay(socket, payload, "message", "receive-message", (message) => ({
                username: socket.user.username,
                message
            })));

        handle(socket, "code-change", (payload) =>
            relay(socket, payload, "code", "code-change", (code) => code));
    });

    return io;
}

module.exports = { attachSockets };
