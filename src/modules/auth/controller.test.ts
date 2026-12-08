import type { Request, Response } from "express";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from "@jest/globals";

import type { AuthenticatedRequest } from "../../types/express.js";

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

let controller: typeof import("./controller.js");
let service: typeof import("./service.js");
let generateGoogleAuthUrlMock: jest.MockedFunction<
  typeof import("../../utils/googleOAuth.js").generateGoogleAuthUrl
>;
let getGoogleUserMock: jest.MockedFunction<
  typeof import("../../utils/googleOAuth.js").getGoogleUser
>;
let generateGoogleOAuthStateMock: jest.MockedFunction<
  typeof import("../../utils/googleOAuthState.js").generateGoogleOAuthState
>;

function createRequest(
  options: {
    userId?: number;
    body?: Request["body"];
    query?: Request["query"];
    cookies?: Request["cookies"];
  } = {},
): Request {
  return {
    user: options.userId
      ? { id: options.userId, role: "USER" }
      : undefined,
    body: options.body ?? {},
    query: options.query ?? {},
    cookies: options.cookies ?? {},
  } as Request;
}

function createResponse(): Response {
  const response = {
    status: jest.fn(),
    json: jest.fn(),
    send: jest.fn(),
    cookie: jest.fn(),
    clearCookie: jest.fn(),
    redirect: jest.fn(),
  };
  response.status.mockReturnValue(response);
  return response as unknown as Response;
}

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
  jest.doMock("../../utils/googleOAuthState.js", () => ({
    generateGoogleOAuthState: jest.fn(() => "state-token"),
  }));

  const [authService, googleOAuth, googleOAuthState] = await Promise.all([
    import("./service.js"),
    import("../../utils/googleOAuth.js"),
    import("../../utils/googleOAuthState.js"),
  ]);
  service = authService;
  controller = await import("./controller.js");
  generateGoogleAuthUrlMock = jest.mocked(googleOAuth.generateGoogleAuthUrl);
  getGoogleUserMock = jest.mocked(googleOAuth.getGoogleUser);
  generateGoogleOAuthStateMock = jest.mocked(
    googleOAuthState.generateGoogleOAuthState,
  );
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
  generateGoogleAuthUrlMock.mockClear();
  getGoogleUserMock.mockReset();
  generateGoogleOAuthStateMock.mockClear();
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

describe("auth controller", () => {
  it("returns profile data for the authenticated user", async () => {
    const user = { id: 12, email: "player@example.com" };
    jest.mocked(service.getProfile).mockResolvedValue(user as never);
    const response = createResponse();

    await controller.profile(
      createRequest({ userId: 12 }) as AuthenticatedRequest,
      response,
    );

    expect(service.getProfile).toHaveBeenCalledWith(12);
    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith({ user });
  });

  it("registers an account and returns status 201", async () => {
    const user = { id: 12, email: "player@example.com" };
    const body = {
      email: "player@example.com",
      username: "Player",
      password: "password123",
      lang: "en" as const,
    };
    jest.mocked(service.register).mockResolvedValue(user as never);
    const response = createResponse();

    await controller.register(createRequest({ body }), response);

    expect(service.register).toHaveBeenCalledWith(body);
    expect(response.status).toHaveBeenCalledWith(201);
    expect(response.json).toHaveBeenCalledWith(user);
  });

  it("sets the refresh token only as an HttpOnly cookie on login", async () => {
    const result = {
      user: { id: 12, email: "player@example.com" },
      accessToken: "access-token",
      refreshToken: "refresh-token",
    };
    jest.mocked(service.login).mockResolvedValue(result as never);
    const response = createResponse();

    await controller.login(
      createRequest({ body: { email: "player@example.com" } }),
      response,
    );

    expect(response.cookie).toHaveBeenCalledWith(
      "refresh_token",
      "refresh-token",
      expect.objectContaining({
        httpOnly: true,
        secure: false,
        sameSite: "lax",
        maxAge: 604_800_000,
      }),
    );
    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith({
      user: result.user,
      accessToken: "access-token",
    });
  });

  it("revokes a refresh token on logout when present and clears the cookie", async () => {
    const response = createResponse();

    await controller.logout(
      createRequest({ cookies: { refresh_token: "refresh-token" } }),
      response,
    );

    expect(service.revokeRefreshToken).toHaveBeenCalledWith("refresh-token");
    expect(response.clearCookie).toHaveBeenCalledWith(
      "refresh_token",
      expect.objectContaining({ httpOnly: true, sameSite: "lax" }),
    );
    expect(response.status).toHaveBeenCalledWith(204);
  });

  it("rejects refresh requests without a refresh cookie", async () => {
    await expect(
      controller.refresh(createRequest(), createResponse()),
    ).rejects.toMatchObject({ code: "INVALID_REFRESH_TOKEN" });
    expect(service.refresh).not.toHaveBeenCalled();
  });

  it("sets OAuth state cookie and redirects to Google", () => {
    const response = createResponse();

    controller.googleAuth(createRequest(), response);

    expect(generateGoogleOAuthStateMock).toHaveBeenCalled();
    expect(response.cookie).toHaveBeenCalledWith(
      "google_oauth_state",
      "state-token",
      expect.objectContaining({
        httpOnly: true,
        sameSite: "lax",
        maxAge: 300_000,
      }),
    );
    expect(generateGoogleAuthUrlMock).toHaveBeenCalledWith("state-token");
    expect(response.redirect).toHaveBeenCalledWith(
      "https://accounts.google.test/auth",
    );
  });

  it("rejects a Google callback whose OAuth state does not match", async () => {
    const response = createResponse();

    await expect(
      controller.googleCallback(
        createRequest({
          query: { state: "different-state", code: "google-code" },
          cookies: { google_oauth_state: "stored-state" },
        }),
        response,
      ),
    ).rejects.toMatchObject({ code: "INVALID_GOOGLE_OAUTH_STATE" });

    expect(response.clearCookie).toHaveBeenCalledWith(
      "google_oauth_state",
      expect.any(Object),
    );
    expect(getGoogleUserMock).not.toHaveBeenCalled();
  });
});
