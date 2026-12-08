import jwt from "jsonwebtoken";
import request from "supertest";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";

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

let app: typeof import("../../app.js").default;
let service: typeof import("./service.js");
let accessToken: string;

beforeAll(async () => {
  Object.assign(process.env, testEnv);

  jest.doMock("./service.js", () => ({
    health: jest.fn(),
    getProfile: jest.fn(),
    updateProfile: jest.fn(),
    changePassword: jest.fn(),
    register: jest.fn(),
    resendVerification: jest.fn(),
    forgotPassword: jest.fn(),
    resetPassword: jest.fn(),
    login: jest.fn(),
    verifyEmail: jest.fn(),
    revokeRefreshToken: jest.fn(),
    refresh: jest.fn(),
    loginWithGoogle: jest.fn(),
  }));
  jest.doMock("../../utils/googleOAuth.js", () => ({
    generateGoogleAuthUrl: jest.fn(() => "https://accounts.google.test/auth"),
    getGoogleUser: jest.fn(),
  }));

  service = await import("./service.js");
  app = (await import("../../app.js")).default;
  accessToken = jwt.sign({ role: "USER" }, testEnv.JWT_ACCESS_SECRET, {
    subject: "12",
    expiresIn: "15m",
  });
});

beforeEach(() => {
  jest.mocked(service.health).mockReset();
  jest.mocked(service.getProfile).mockReset();
  jest.mocked(service.updateProfile).mockReset();
  jest.mocked(service.changePassword).mockReset();
  jest.mocked(service.register).mockReset();
  jest.mocked(service.resendVerification).mockReset();
  jest.mocked(service.forgotPassword).mockReset();
  jest.mocked(service.resetPassword).mockReset();
  jest.mocked(service.login).mockReset();
  jest.mocked(service.verifyEmail).mockReset();
  jest.mocked(service.revokeRefreshToken).mockReset();
  jest.mocked(service.refresh).mockReset();
  jest.mocked(service.loginWithGoogle).mockReset();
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

describe("/api/auth", () => {
  it("validates registration input before calling the service", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({ email: "bad-email", username: "x", password: "short" })
      .expect(400);

    expect(response.body.error.code).toBe("VALIDATION_ERROR");
    expect(service.register).not.toHaveBeenCalled();
  });

  it("normalizes registration input and returns the created user", async () => {
    const user = { id: 12, email: "player@example.com" };
    jest.mocked(service.register).mockResolvedValue(user as never);

    const response = await request(app)
      .post("/api/auth/register")
      .send({
        email: " PLAYER@EXAMPLE.COM ",
        username: " Player ",
        password: "password123",
        lang: "pl",
      })
      .expect(201);

    expect(response.body).toEqual(user);
    expect(service.register).toHaveBeenCalledWith({
      email: "player@example.com",
      username: "Player",
      password: "password123",
      lang: "pl",
    });
  });

  it("returns an access token and stores the refresh token in an HttpOnly cookie", async () => {
    const result = {
      user: { id: 12, email: "player@example.com" },
      accessToken: "access-token",
      refreshToken: "secret-refresh-token",
    };
    jest.mocked(service.login).mockResolvedValue(result as never);

    const response = await request(app)
      .post("/api/auth/login")
      .send({ email: "PLAYER@example.com", password: "password123" })
      .expect(200);

    expect(response.body).toEqual({
      user: result.user,
      accessToken: "access-token",
    });
    expect(response.body).not.toHaveProperty("refreshToken");
    expect(response.headers["set-cookie"]?.[0]).toMatch(/refresh_token=/);
    expect(response.headers["set-cookie"]?.[0]).toMatch(/HttpOnly/i);
    expect(service.login).toHaveBeenCalledWith({
      email: "player@example.com",
      password: "password123",
    });
  });

  it("protects the profile endpoint and resolves the user from the access token", async () => {
    const responseUnauthorized = await request(app)
      .get("/api/auth/profile")
      .expect(401);
    expect(responseUnauthorized.body.error.code).toBe("INVALID_ACCESS_TOKEN");

    const user = { id: 12, email: "player@example.com" };
    jest.mocked(service.getProfile).mockResolvedValue(user as never);
    const response = await request(app)
      .get("/api/auth/profile")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(200);

    expect(response.body).toEqual({ user });
    expect(service.getProfile).toHaveBeenCalledWith(12);
  });

  it("rejects a non-admin user from the admin profile endpoint", async () => {
    const response = await request(app)
      .get("/api/auth/admin-profile")
      .set("Authorization", `Bearer ${accessToken}`)
      .expect(403);

    expect(response.body.error.code).toBe("FORBIDDEN");
  });

  it("does not accept a refresh token from the body", async () => {
    const response = await request(app)
      .post("/api/auth/refresh")
      .send({ refreshToken: "body-token" })
      .expect(401);

    expect(response.body.error.code).toBe("INVALID_REFRESH_TOKEN");
    expect(service.refresh).not.toHaveBeenCalled();
  });

  it("revokes refresh token from cookie and clears it on logout", async () => {
    const response = await request(app)
      .post("/api/auth/logout")
      .set("Cookie", "refresh_token=refresh-cookie-token")
      .expect(204);

    expect(service.revokeRefreshToken).toHaveBeenCalledWith(
      "refresh-cookie-token",
    );
    expect(response.headers["set-cookie"]?.[0]).toMatch(/refresh_token=;/);
  });
});
