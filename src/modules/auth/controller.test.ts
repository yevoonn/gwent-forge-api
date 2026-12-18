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
  it("returns auth health service data", () => {
    jest.mocked(service.health).mockReturnValue({ status: "ok" } as never);
    const response = createResponse();

    controller.health(createRequest(), response);

    expect(service.health).toHaveBeenCalled();
    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith({ status: "ok" });
  });

  it("allows auth health service errors to propagate", () => {
    jest.mocked(service.health).mockImplementation(() => {
      throw new Error("health error");
    });

    expect(() =>
      controller.health(createRequest(), createResponse()),
    ).toThrow("health error");
  });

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

  it("updates profile and change-password handlers", async () => {
    const user = { id: 12, username: "NewPlayer" };
    jest.mocked(service.updateProfile).mockResolvedValue(user as never);
    jest.mocked(service.changePassword).mockResolvedValue(undefined);
    const updateResponse = createResponse();

    await controller.updateProfile(
      createRequest({
        userId: 12,
        body: { username: "NewPlayer" },
      }) as AuthenticatedRequest,
      updateResponse,
    );

    expect(service.updateProfile).toHaveBeenCalledWith(12, {
      username: "NewPlayer",
    });
    expect(updateResponse.status).toHaveBeenCalledWith(200);
    expect(updateResponse.json).toHaveBeenCalledWith({ user });

    const passwordResponse = createResponse();
    await controller.changePassword(
      createRequest({
        userId: 12,
        body: { newPassword: "new-password" },
      }) as AuthenticatedRequest,
      passwordResponse,
    );

    expect(service.changePassword).toHaveBeenCalledWith(12, {
      newPassword: "new-password",
    });
    expect(passwordResponse.status).toHaveBeenCalledWith(204);
    expect(passwordResponse.send).toHaveBeenCalled();
  });

  it("returns the admin profile for an authenticated admin", () => {
    const response = createResponse();
    const request = createRequest({ userId: 12 }) as AuthenticatedRequest;
    request.user.role = "ADMIN";

    controller.adminProfile(request, response);

    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith({
      message: "You have access to the admin profile",
      user: request.user,
    });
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

  it("handles resend verification, forgot/reset password and verify email", async () => {
    jest.mocked(service.resendVerification).mockResolvedValue(undefined);
    jest.mocked(service.forgotPassword).mockResolvedValue(undefined);
    jest.mocked(service.resetPassword).mockResolvedValue(undefined);
    jest.mocked(service.verifyEmail).mockResolvedValue({
      id: 12,
      email: "player@example.com",
    } as never);

    const resendResponse = createResponse();
    await controller.resendVerification(
      createRequest({ body: { email: "player@example.com", lang: "pl" } }),
      resendResponse,
    );
    expect(service.resendVerification).toHaveBeenCalledWith({
      email: "player@example.com",
      lang: "pl",
    });
    expect(resendResponse.status).toHaveBeenCalledWith(204);

    const forgotResponse = createResponse();
    await controller.forgotPassword(
      createRequest({ body: { email: "player@example.com", lang: "pl" } }),
      forgotResponse,
    );
    expect(service.forgotPassword).toHaveBeenCalledWith({
      email: "player@example.com",
      lang: "pl",
    });
    expect(forgotResponse.status).toHaveBeenCalledWith(200);

    const resetResponse = createResponse();
    await controller.resetPassword(
      createRequest({ body: { token: "token", newPassword: "new-password" } }),
      resetResponse,
    );
    expect(service.resetPassword).toHaveBeenCalledWith({
      token: "token",
      newPassword: "new-password",
    });
    expect(resetResponse.status).toHaveBeenCalledWith(200);

    const verifyResponse = createResponse();
    await controller.verifyEmail(
      createRequest({ body: { token: "verification-token" } }),
      verifyResponse,
    );
    expect(service.verifyEmail).toHaveBeenCalledWith({
      token: "verification-token",
    });
    expect(verifyResponse.status).toHaveBeenCalledWith(200);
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

  it("clears the refresh cookie and skips revocation when logout has no cookie", async () => {
    const response = createResponse();

    await controller.logout(createRequest(), response);

    expect(service.revokeRefreshToken).not.toHaveBeenCalled();
    expect(response.clearCookie).toHaveBeenCalledWith(
      "refresh_token",
      expect.objectContaining({ httpOnly: true, sameSite: "lax" }),
    );
  });

  it("rejects refresh requests without a refresh cookie", async () => {
    await expect(
      controller.refresh(createRequest(), createResponse()),
    ).rejects.toMatchObject({ code: "INVALID_REFRESH_TOKEN" });
    expect(service.refresh).not.toHaveBeenCalled();
  });

  it("rotates refresh cookie and returns the refreshed session", async () => {
    jest.mocked(service.refresh).mockResolvedValue({
      user: { id: 12, email: "player@example.com" },
      accessToken: "new-access-token",
      refreshToken: "new-refresh-token",
    } as never);
    const response = createResponse();

    await controller.refresh(
      createRequest({ cookies: { refresh_token: "old-refresh-token" } }),
      response,
    );

    expect(service.refresh).toHaveBeenCalledWith("old-refresh-token");
    expect(response.cookie).toHaveBeenCalledWith(
      "refresh_token",
      "new-refresh-token",
      expect.objectContaining({
        httpOnly: true,
        sameSite: "lax",
        maxAge: 604_800_000,
      }),
    );
    expect(response.status).toHaveBeenCalledWith(200);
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

  it("redirects after Google OAuth cancellation", async () => {
    const response = createResponse();

    await controller.googleCallback(
      createRequest({
        query: { state: "state-token", error: "access_denied" },
        cookies: { google_oauth_state: "state-token" },
      }),
      response,
    );

    expect(response.clearCookie).toHaveBeenCalled();
    expect(response.redirect).toHaveBeenCalledWith(
      "http://localhost:3000/?googleAuthError=cancelled",
    );
    expect(getGoogleUserMock).not.toHaveBeenCalled();
  });

  it("rejects a Google callback without an authorization code", async () => {
    const response = createResponse();

    await expect(
      controller.googleCallback(
        createRequest({
          query: { state: "state-token" },
          cookies: { google_oauth_state: "state-token" },
        }),
        response,
      ),
    ).rejects.toMatchObject({ code: "MISSING_GOOGLE_OAUTH_CODE" });
    expect(getGoogleUserMock).not.toHaveBeenCalled();
  });

  it("completes a Google callback and sets the refresh cookie", async () => {
    const googleUser = {
      providerAccountId: "google-42",
      email: "player@example.com",
      emailVerified: true,
    };
    getGoogleUserMock.mockResolvedValue(googleUser);
    jest.mocked(service.loginWithGoogle).mockResolvedValue({
      user: { id: 12, email: "player@example.com" },
      accessToken: "access-token",
      refreshToken: "google-refresh-token",
    } as never);
    const response = createResponse();

    await controller.googleCallback(
      createRequest({
        query: { state: "state-token", code: "google-code" },
        cookies: { google_oauth_state: "state-token" },
      }),
      response,
    );

    expect(getGoogleUserMock).toHaveBeenCalledWith("google-code");
    expect(service.loginWithGoogle).toHaveBeenCalledWith(googleUser);
    expect(response.cookie).toHaveBeenCalledWith(
      "refresh_token",
      "google-refresh-token",
      expect.objectContaining({
        httpOnly: true,
        sameSite: "lax",
        maxAge: 604_800_000,
      }),
    );
    expect(response.redirect).toHaveBeenCalledWith(
      "http://localhost:3000/?googleAuthSuccess=1",
    );
  });

  it("redirects for a Google account that is not linked", async () => {
    getGoogleUserMock.mockResolvedValue({
      providerAccountId: "google-42",
      email: "player@example.com",
      emailVerified: true,
    });
    const AuthenticationError =
      (await import("../../errors/AuthenticationError.js")).default;
    jest.mocked(service.loginWithGoogle).mockRejectedValue(
      new AuthenticationError(
        "GOOGLE_ACCOUNT_NOT_LINKED",
        "Google account is not linked",
      ),
    );
    const response = createResponse();

    await controller.googleCallback(
      createRequest({
        query: { state: "state-token", code: "google-code" },
        cookies: { google_oauth_state: "state-token" },
      }),
      response,
    );

    expect(response.redirect).toHaveBeenCalledWith(
      "http://localhost:3000/?googleAuthError=account_not_linked",
    );
  });

  it("propagates an unhandled Google callback error", async () => {
    getGoogleUserMock.mockResolvedValue({
      providerAccountId: "google-42",
      email: "player@example.com",
      emailVerified: true,
    });
    const error = new Error("Google login failed");
    jest.mocked(service.loginWithGoogle).mockRejectedValue(error);

    await expect(
      controller.googleCallback(
        createRequest({
          query: { state: "state-token", code: "google-code" },
          cookies: { google_oauth_state: "state-token" },
        }),
        createResponse(),
      ),
    ).rejects.toBe(error);
  });
});
