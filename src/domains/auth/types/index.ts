// Authentication Domain Types

export interface User {
  id: string;
  email: string;
  name: string;
  lastname?: string; // Last name field
  role?: string;
  department?: string;
  avatar?: string;
  password?: string; // Only for internal use, never sent to client
  hashType?: "none" | "argon2"; // Password hashing type: "none" for clear text, "argon2" for Argon2 hashing
  createdAt?: Date | string;
  updatedAt?: Date | string;
}

export interface LoginCredentials {
  email: string;
  password: string;
}

/** Mirrors app user `entityType` entries; embedded in JWT for SSR/auth continuity. */
export type JWTPayloadEntityType = Array<{
  id: string;
  icon?: string;
  color?: string;
  label?: string;
}>;

export interface JWTPayload {
  userId: string;
  email: string;
  name: string;
  /** Present on auth-backend JWTs (email is often omitted). */
  username?: string;
  role?: string;
  /** From login user profile; fallback for system-admin checks when `isAdmin` is absent. */
  entityType?: JWTPayloadEntityType;
  /**
   * From verified auth JWT `is_admin` (Genora System Admin and/or ADMIN_USERS).
   * Prefer this over entityType label matching for System Administrator ACL.
   */
  isAdmin?: boolean;
  iat?: number;
  exp?: number;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface LoginResponse {
  success: boolean;
  user?: {
    id: string;
    email: string;
    name: string;
    lastname?: string;
    role?: string;
    department?: string;
    avatar?: string;
  };
  tokens?: AuthTokens;
  message?: string;
  error?: string;
}

export interface TokenValidationResponse {
  valid: boolean;
  payload?: JWTPayload;
  error?: string;
}

