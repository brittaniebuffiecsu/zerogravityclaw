// ── Dashboard Access Control ─────────────────────────────────────
// The dashboard exposes privileged endpoints (terminal spawn, macro
// execution, settings with provider keys). Requests that do not come
// straight from the local machine must present the dashboard token.

import crypto from "crypto";
import type express from "express";
import type { IncomingMessage } from "http";

const TOKEN_COOKIE = "zgc_access";
const TOKEN_HEADER = "x-gravity-token";
const LOOPBACK_ADDRESSES = new Set(["127.0.0.1", "::1", "::ffff:127.0.0.1"]);

/** Paths that carry their own authentication or must stay reachable. */
const UNPROTECTED_PREFIXES = ["/health", "/api/v1", "/webhook"];

/** Presence of any of these means the request was proxied (e.g. a tunnel). */
const FORWARD_HEADERS = [
  "x-forwarded-for",
  "x-forwarded-host",
  "x-real-ip",
  "x-original-forwarded-for",
  "cf-connecting-ip",
  "cf-ray",
  "forwarded",
];

export function getDashboardToken(): string {
  return String(process.env.GRAVITY_DASHBOARD_TOKEN || process.env.GRAVITY_API_KEY || "").trim();
}

export function getAllowedOrigins(): string[] {
  return String(process.env.DASHBOARD_ALLOWED_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function safeEquals(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

function isProxied(req: IncomingMessage): boolean {
  return FORWARD_HEADERS.some((header) => Boolean(req.headers[header]));
}

/** True when the request originates from the machine running the server. */
export function isLocalRequest(req: IncomingMessage): boolean {
  if (isProxied(req)) return false;
  const address = req.socket?.remoteAddress || "";
  return LOOPBACK_ADDRESSES.has(address);
}

function readCookie(req: IncomingMessage, name: string): string {
  const header = req.headers.cookie;
  if (!header) return "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return "";
}

function presentedToken(req: IncomingMessage): string {
  const auth = String(req.headers.authorization || "");
  if (auth.startsWith("Bearer ")) return auth.slice("Bearer ".length).trim();

  const headerToken = req.headers[TOKEN_HEADER];
  if (typeof headerToken === "string" && headerToken.trim()) return headerToken.trim();

  const queryToken = new URL(req.url || "/", "http://localhost").searchParams.get("token");
  if (queryToken) return queryToken.trim();

  return readCookie(req, TOKEN_COOKIE);
}

/** Authorizes an HTTP request or WebSocket upgrade against the dashboard token. */
export function isAuthorizedRequest(req: IncomingMessage): boolean {
  if (isLocalRequest(req)) return true;
  const token = getDashboardToken();
  if (!token) return false;
  const supplied = presentedToken(req);
  return Boolean(supplied) && safeEquals(supplied, token);
}

function isUnprotected(path: string): boolean {
  return UNPROTECTED_PREFIXES.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
}

/**
 * Restricts CORS to explicitly allowed origins. The bundled UI is served from
 * the same origin, so no cross-origin access is granted by default.
 */
export function corsPolicy(req: express.Request, res: express.Response, next: express.NextFunction): void {
  const origin = req.headers.origin;
  const allowed = getAllowedOrigins();
  res.setHeader("Vary", "Origin");

  if (origin && allowed.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", `Content-Type, Authorization, ${TOKEN_HEADER}`);
  }

  if (req.method === "OPTIONS") {
    res.sendStatus(204);
    return;
  }

  next();
}

/** Requires the dashboard token for any request that is not local. */
export function requireDashboardAccess(
  req: express.Request,
  res: express.Response,
  next: express.NextFunction,
): void {
  if (isUnprotected(req.path)) {
    next();
    return;
  }

  if (isLocalRequest(req)) {
    next();
    return;
  }

  const token = getDashboardToken();
  if (!token) {
    res.status(403).json({
      error:
        "Remote access is disabled. Set GRAVITY_DASHBOARD_TOKEN to reach this dashboard from outside the host machine.",
    });
    return;
  }

  if (!isAuthorizedRequest(req)) {
    res.status(401).json({ error: "Unauthorized. Missing or invalid dashboard token." });
    return;
  }

  if (typeof req.query.token === "string" && req.query.token) {
    res.cookie?.(TOKEN_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: req.protocol === "https",
      maxAge: 12 * 60 * 60 * 1000,
    });
  }

  next();
}
