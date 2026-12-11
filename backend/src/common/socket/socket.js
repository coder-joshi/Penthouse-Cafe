import { Server } from "socket.io";
import { verifyAccessToken } from "../utils/jwt.utils.js";
import { corsOriginHandler } from "../config/cors.js";

let io;

/**
 * Initialize Socket.io on the given HTTP server.
 * Call this once in server.js after creating the http server.
 */
const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: corsOriginHandler,
      credentials: true,
    },
  });

  // Authenticate admin tokens & normalize guest table info before completing handshake
  io.use((socket, next) => {
    const { token, tableNumber } = socket.handshake.auth || {};

    if (token) {
      try {
        const decoded = verifyAccessToken(token);
        if (decoded.role !== "admin") {
          return next(new Error("FORBIDDEN"));
        }
        socket.data.isAdmin = true;
        socket.data.userId = decoded.id;
      } catch {
        console.warn(`[socket] Invalid admin token rejected for ${socket.id}`);
        return next(new Error("UNAUTHORIZED"));
      }
    }

    if (tableNumber !== undefined && tableNumber !== null && String(tableNumber).trim() !== "") {
      socket.data.tableNumber = String(tableNumber).trim();
    }

    return next();
  });

  io.on("connection", (socket) => {
    // ── Admin socket connection ──────────────────────────────────────────
    if (socket.data.isAdmin) {
      socket.join("admin");
      console.log(`[socket] Admin connected: ${socket.id}`);
    }

    // ── Guest socket connection ──────────────────────────────────────────
    if (socket.data.tableNumber) {
      const room = `table-${socket.data.tableNumber}`;
      socket.join(room);
      console.log(`[socket] Guest joined room ${room}: ${socket.id}`);
    }

    socket.on("disconnect", (reason) => {
      console.log(`[socket] Disconnected (${reason}): ${socket.id}`);
    });
  });

  return io;
};

/**
 * Get the initialized io instance.
 * Use this in services/controllers to emit events.
 */
const getIO = () => {
  if (!io) throw new Error("Socket.io not initialized — call initSocket first");
  return io;
};

export { initSocket, getIO };
