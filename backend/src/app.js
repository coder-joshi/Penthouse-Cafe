import express from "express";
import authRoutes from "./modules/auth/auth.routes.js";
import cartRoutes from "./modules/cart/cart.routes.js";
import guestRoutes from "./modules/guest/guest.routes.js";
import orderRoutes from "./modules/order/order.routes.js";
import menuRoutes from "./modules/menu/menu.routes.js";
import cookieParser from "cookie-parser";
import { isAllowedOrigin } from "./common/config/cors.js";
import { createRateLimiter } from "./common/middleware/rateLimit.middleware.js";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

// Basic security headers
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  next();
});

// CORS — allow Vite dev server, LAN IPs in dev, & configured production frontend
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }

  res.setHeader("Access-Control-Allow-Credentials", "true");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization,x-guest-token");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

// Ping endpoint for 15 min keep-alive
app.get("/ping", (req, res) => {
  res.status(200).send("pong");
});

app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true, limit: "100kb" }));
app.use(cookieParser());

const authLimiter = createRateLimiter({ windowMs: 15 * 60_000, max: 30, message: "Too many auth attempts. Please wait a few minutes." });
const guestLimiter = createRateLimiter({ windowMs: 15 * 60_000, max: 40, message: "Too many registration requests. Please try again shortly." });
const orderLimiter = createRateLimiter({ windowMs: 5 * 60_000, max: 60 });

app.use("/api/v1/auth", authLimiter, authRoutes);
app.use("/api/v1/cart", cartRoutes);
app.use("/api/v1/guests", guestLimiter, guestRoutes);
app.use("/api/v1/orders", orderLimiter, orderRoutes);
app.use("/api/v1/menu", menuRoutes);

// Global error handler — maps Mongoose & JWT errors to clean HTTP status codes
app.use((err, req, res, next) => {
  if (err?.name === "CastError") {
    return res.status(400).json({ success: false, message: "Invalid resource identifier" });
  }
  if (err?.name === "ValidationError") {
    const details = Object.values(err.errors || {})
      .map((e) => e.message)
      .join("; ");
    return res.status(400).json({ success: false, message: details || "Validation failed" });
  }
  if (err?.code === 11000) {
    return res.status(409).json({ success: false, message: "Duplicate record already exists" });
  }
  if (err?.name === "JsonWebTokenError" || err?.name === "TokenExpiredError") {
    return res.status(401).json({ success: false, message: "Invalid or expired token" });
  }

  const status = err.statusCode || 500;
  const message = err.isOperational ? err.message : "Internal server error";
  if (!err.isOperational) {
    console.error("[error]", err);
  }
  res.status(status).json({ success: false, message });
});

export default app;
