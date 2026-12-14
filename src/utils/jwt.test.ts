import { afterAll, beforeAll, describe, expect, it } from "@jest/globals";

const testEnv = {
  JWT_ACCESS_SECRET: "test-access-secret",
  JWT_ACCESS_EXPIRES_IN: "15m",
  JWT_REFRESH_SECRET: "test-refresh-secret",
  JWT_REFRESH_EXPIRES_IN: "7d",
  FRONTEND_URL: "http://localhost:3000",
  EMAIL_VERIFICATION_TOKEN_EXPIRES_IN: "1d",
  PASSWORD_RESET_TOKEN_EXPIRES_IN: "1h",
  RESEND_API_KEY: "test-resend-api-key",
  GOOGLE_CLIENT_ID: "test-google-client-id",
  GOOGLE_CLIENT_SECRET: "test-google-client-secret",
  GOOGLE_CALLBACK_URL: "http://localhost:3000/auth/callback",
  GOOGLE_OAUTH_STATE_MAX_AGE: "300s",
};

const previousEnv = Object.fromEntries(
  Object.keys(testEnv).map((key) => [key, process.env[key]]),
);

let jwtUtils: typeof import("./jwt.js");

beforeAll(async () => {
  Object.assign(process.env, testEnv);
  jwtUtils = await import("./jwt.js");
});

afterAll(() => {
  for (const [key, value] of Object.entries(previousEnv)) {
    if (value === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = value;
    }
  }
});

describe("JWT utilities", () => {
  it("generates and verifies access tokens with the user's id and role", () => {
    const token = jwtUtils.generateAccessToken({ id: 12, role: "USER" });

    expect(jwtUtils.verifyAccessToken(token)).toMatchObject({
      sub: "12",
      role: "USER",
    });
  });

  it("generates refresh tokens with a separate verification secret", () => {
    const token = jwtUtils.generateRefreshToken(12);

    expect(jwtUtils.verifyRefreshToken(token)).toMatchObject({ sub: "12" });
    expect(() => jwtUtils.verifyAccessToken(token)).toThrow();
  });

  it.each([
    ["1s", 1_000],
    ["15m", 900_000],
    ["2h", 7_200_000],
    ["7d", 604_800_000],
  ])("converts %s to milliseconds", (duration, milliseconds) => {
    expect(jwtUtils.parseJWTDuration(duration)).toBe(milliseconds);
  });

  it.each([undefined, "", "300", "1w", "15 m"])(
    "rejects invalid duration %s",
    (duration) => {
      expect(() => jwtUtils.parseJWTDuration(duration)).toThrow(
        `Invalid JWT duration: ${duration}`,
      );
    },
  );
});
