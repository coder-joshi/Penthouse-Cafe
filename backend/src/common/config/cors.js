const normalizeOrigin = (url) => url.trim().replace(/\/+$/, "");

const LOCAL_NETWORK_ORIGIN_REGEX =
  /^https?:\/\/(localhost|127\.0\.0\.1|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3})(:\d+)?$/;

const DEFAULT_ALLOWED_ORIGINS = [
  "https://penthouse-cafe-ten.vercel.app",
];

export const isAllowedOrigin = (origin) => {
  // Allow non-browser / same-origin requests with no Origin header
  if (!origin) return true;

  const normalized = normalizeOrigin(origin);

  const configuredOrigins = (process.env.FRONTEND_URL || "")
    .split(",")
    .map((u) => normalizeOrigin(u))
    .filter(Boolean);

  if (
    configuredOrigins.includes(normalized) ||
    DEFAULT_ALLOWED_ORIGINS.includes(normalized)
  ) {
    return true;
  }

  // In non-production, allow localhost and local LAN IPs on any port
  if (process.env.NODE_ENV !== "production" && LOCAL_NETWORK_ORIGIN_REGEX.test(normalized)) {
    return true;
  }

  return false;
};

export const corsOriginHandler = (origin, callback) => {
  if (isAllowedOrigin(origin)) {
    return callback(null, true);
  }
  return callback(new Error(`Origin ${origin} not allowed by CORS`));
};
