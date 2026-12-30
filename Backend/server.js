require('dotenv').config();
const http = require("http");
const app = require("./Src/app");
const connectDB = require("./Src/DB/db");
const redis = require("./Src/DB/redis");
const { attachSockets } = require("./Src/socket");

const server = http.createServer(app);
const io = attachSockets(server, app);

async function start() {
    if (!process.env.JWT_SECRET) {
        throw new Error("JWT_SECRET is not set");
    }
    await connectDB();
    const port = process.env.PORT || 3000;
    server.listen(port, () => {
        console.log(`Server is running on port ${port}`);
    });
}

start().catch((error) => {
    console.error("[CodeSync] Startup failed:", error.message);
    process.exit(1);
});

// Graceful shutdown handling. io.close() also closes the HTTP server.
process.on("SIGTERM", () => {
    console.log("[CodeSync] SIGTERM signal received: closing HTTP server...");
    io.close(() => {
        console.log("[CodeSync] HTTP server closed.");
        redis.disconnect();
        process.exit(0);
    });
});

module.exports = { redis, server, io };
