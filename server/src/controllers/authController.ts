import type { Request, Response } from "express";
import { OAuth2Client } from "google-auth-library";
import { UserModel } from "../models/User";
import {
  startPhoneVerification,
  verifyPhoneVerification,
} from "../services/otpService";
import { createAccessToken } from "../utils/jwt";

function normalizePhoneNumber(input: string) {
  const trimmed = String(input || "").trim();
  const digits = trimmed.replace(/\D/g, "");

  if (trimmed.startsWith("+") && digits.length >= 10) {
    return `+${digits}`;
  }

  if (digits.length === 10) {
    return `+91${digits}`;
  }

  if (digits.length > 10) {
    return `+${digits}`;
  }

  return trimmed;
}

function getGoogleClientId() {
  return process.env.GOOGLE_CLIENT_ID || "";
}

function getGoogleClientSecret() {
  return process.env.GOOGLE_CLIENT_SECRET || "";
}

function getAllowedGoogleOrigins() {
  const configured = String(process.env.GOOGLE_ALLOWED_ORIGINS || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  if (configured.length > 0) {
    return configured;
  }

  return [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:3000",
    "http://127.0.0.1:3000",
  ];
}

function validateGoogleRedirectUri(redirectUri: string) {
  if (!redirectUri) {
    throw new Error("Google redirect origin is required");
  }

  let parsed: URL;
  try {
    parsed = new URL(redirectUri);
  } catch {
    throw new Error("Google redirect origin is invalid");
  }

  const origin = parsed.origin;
  if (!getAllowedGoogleOrigins().includes(origin)) {
    throw new Error("Google redirect origin is not allowed");
  }

  return origin;
}

async function exchangeGoogleAuthorizationCode(
  code: string,
  redirectUri: string,
) {
  const clientId = getGoogleClientId();
  const clientSecret = getGoogleClientSecret();

  if (!clientId || !clientSecret) {
    throw new Error("Google OAuth is not configured on the server");
  }

  const validatedRedirectUri = validateGoogleRedirectUri(redirectUri);
  const oauthClient = new OAuth2Client({
    clientId,
    clientSecret,
    redirectUri: validatedRedirectUri,
  });

  const { tokens } = await oauthClient.getToken({
    code,
    redirect_uri: validatedRedirectUri,
  });

  if (!tokens.id_token) {
    throw new Error("Google did not return an ID token");
  }

  const ticket = await oauthClient.verifyIdToken({
    idToken: tokens.id_token,
    audience: clientId,
  });
  const payload = ticket.getPayload();

  if (!payload?.sub) {
    throw new Error("Google user payload is invalid");
  }

  return {
    uid: payload.sub,
    displayName: payload.name || payload.email || "Score Wala User",
    email: payload.email || "",
    photoURL: payload.picture || "",
    emailVerified: Boolean(payload.email_verified),
  };
}

function sanitizeUser(doc: any) {
  if (!doc) return null;
  const value = doc.toObject ? doc.toObject() : doc;
  return {
    uid: value.uid || value._id,
    displayName: value.displayName,
    email: value.email || "",
    phoneNumber: value.phoneNumber || "",
    photoURL: value.photoURL || "",
    role: value.role || "user",
  };
}

function buildAuthResponse(doc: any) {
  const user = sanitizeUser(doc);
  return {
    user,
    token: createAccessToken({
      uid: user.uid,
      role: user.role || "user",
    }),
  };
}

async function upsertPhoneUser(input: {
  phoneNumber: string;
  displayName?: string;
  email?: string;
  photoURL?: string;
}) {
  const phoneNumber = normalizePhoneNumber(input.phoneNumber || "");
  if (!phoneNumber) {
    throw new Error("Phone number is required");
  }

  const uid = `phone_${phoneNumber.replace(/[^0-9]/g, "")}`;

  return (UserModel as any).findByIdAndUpdate(
    uid,
    {
      _id: uid,
      uid,
      displayName:
        String(input.displayName || "").trim() ||
        `User_${phoneNumber.slice(-4)}`,
      email: String(input.email || "")
        .trim()
        .toLowerCase(),
      phoneNumber,
      photoURL: String(input.photoURL || "").trim(),
      authProvider: "phone",
      role: "user",
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );
}

export async function getUser(req: Request, res: Response) {
  if (!req.authUser) {
    return res.status(401).json({ error: "Unauthorized" });
  }
  if (req.authUser.uid !== req.params.uid && req.authUser.role !== "admin") {
    return res.status(403).json({ error: "Forbidden" });
  }
  const user = await (UserModel as any).findById(req.params.uid).lean();
  if (!user) {
    return res.status(404).json({ error: "User not found" });
  }
  return res.json(sanitizeUser(user));
}
export async function googleLogin(req: Request, res: Response) {
  const code = String(req.body?.code || "").trim();
  const redirectUri = String(req.body?.redirectUri || "").trim();

  if (!code) {
    return res
      .status(400)
      .json({ error: "Google authorization code is required" });
  }

  let googleUser: {
    uid: string;
    displayName: string;
    email: string;
    photoURL: string;
    emailVerified: boolean;
  };

  try {
    googleUser = await exchangeGoogleAuthorizationCode(code, redirectUri);
  } catch (error) {
    return res.status(401).json({
      error: error instanceof Error ? error.message : "Google login failed",
    });
  }

  const safeEmail = String(googleUser.email || "")
    .trim()
    .toLowerCase();
  const safeGoogleId = String(googleUser.uid || "").trim();
  if (!safeGoogleId) {
    return res
      .status(400)
      .json({ error: "Google account identifier is required" });
  }
  const uid = `google_${safeGoogleId}`;

  const user = await (UserModel as any).findByIdAndUpdate(
    uid,
    {
      _id: uid,
      uid,
      displayName: googleUser.displayName || safeEmail || "Score Wala User",
      email: safeEmail,
      photoURL: googleUser.photoURL || "",
      googleId: safeGoogleId,
      authProvider: "google",
      role: "user",
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );

  return res.json({
    ...buildAuthResponse(user),
    isNewUser: !user?.createdAt || !user?.updatedAt,
  });
}

export async function startPhoneLogin(req: Request, res: Response) {
  const phoneNumber = normalizePhoneNumber(String(req.body?.phoneNumber || ""));
  if (!phoneNumber) {
    return res.status(400).json({ error: "Phone number is required" });
  }

  try {
    const result = await startPhoneVerification(phoneNumber);
    return res.json({
      success: result.success,
      provider: result.provider,
      phoneNumber,
    });
  } catch (error) {
    return res.status(503).json({
      error:
        error instanceof Error
          ? error.message
          : "Unable to start phone verification",
    });
  }
}

export async function verifyPhoneLogin(req: Request, res: Response) {
  const phoneNumber = normalizePhoneNumber(String(req.body?.phoneNumber || ""));
  const code = String(req.body?.code || "").trim();

  if (!phoneNumber) {
    return res.status(400).json({ error: "Phone number is required" });
  }

  if (!code) {
    return res.status(400).json({ error: "OTP code is required" });
  }

  try {
    const verification = await verifyPhoneVerification(phoneNumber, code);
    if (!verification.approved) {
      return res.status(401).json({ error: "Invalid OTP code" });
    }

    const user = await upsertPhoneUser({
      phoneNumber,
      displayName: req.body?.displayName,
      email: req.body?.email,
      photoURL: req.body?.photoURL,
    });

    return res.json(buildAuthResponse(user));
  } catch (error) {
    return res.status(401).json({
      error:
        error instanceof Error ? error.message : "Phone verification failed",
    });
  }
}
