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

const oauthClient = {
  generateAuthUrl: jest.fn((..._args: unknown[]) => "https://accounts.google.test/auth"),
  getToken: jest.fn(),
  verifyIdToken: jest.fn(),
};

let googleOAuth: typeof import("./googleOAuth.js");

beforeAll(async () => {
  Object.assign(process.env, testEnv);

  jest.doMock("google-auth-library", () => ({
    OAuth2Client: jest.fn(() => oauthClient),
  }));

  googleOAuth = await import("./googleOAuth.js");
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

beforeEach(() => {
  oauthClient.generateAuthUrl.mockClear();
  oauthClient.getToken.mockReset();
  oauthClient.verifyIdToken.mockReset();
});

describe("Google OAuth utilities", () => {
  it("generates an authorization URL with the supplied state", () => {
    expect(googleOAuth.generateGoogleAuthUrl("state-token")).toBe(
      "https://accounts.google.test/auth",
    );
    expect(oauthClient.generateAuthUrl).toHaveBeenCalledWith({
      access_type: "online",
      scope: ["openid", "email", "profile"],
      state: "state-token",
      prompt: "select_account",
    });
  });

  it("exchanges a code and returns a normalized verified Google identity", async () => {
    oauthClient.getToken.mockResolvedValue({
      tokens: { id_token: "google-id-token" },
    } as never);
    oauthClient.verifyIdToken.mockResolvedValue({
      getPayload: () => ({
        sub: "google-account-42",
        email: "PLAYER@EXAMPLE.COM",
        email_verified: true,
      }),
    } as never);

    await expect(googleOAuth.getGoogleUser("authorization-code")).resolves.toEqual(
      {
        providerAccountId: "google-account-42",
        email: "player@example.com",
        emailVerified: true,
      },
    );

    expect(oauthClient.getToken).toHaveBeenCalledWith("authorization-code");
    expect(oauthClient.verifyIdToken).toHaveBeenCalledWith({
      idToken: "google-id-token",
      audience: "test-google-client-id",
    });
  });

  it("rejects responses without an ID token", async () => {
    oauthClient.getToken.mockResolvedValue({ tokens: {} } as never);

    await expect(googleOAuth.getGoogleUser("authorization-code")).rejects.toThrow(
      "Google did not return an ID token",
    );
    expect(oauthClient.verifyIdToken).not.toHaveBeenCalled();
  });

  it.each([
    [null, "Invalid Google user information"],
    [{ sub: "account", email: "player@example.com", email_verified: false }, "Invalid Google user information"],
    [{ sub: "account", email_verified: true }, "Invalid Google user information"],
  ])("rejects invalid identity payloads", async (payload, errorMessage) => {
    oauthClient.getToken.mockResolvedValue({
      tokens: { id_token: "google-id-token" },
    } as never);
    oauthClient.verifyIdToken.mockResolvedValue({
      getPayload: () => payload,
    } as never);

    await expect(googleOAuth.getGoogleUser("authorization-code")).rejects.toThrow(
      errorMessage,
    );
  });
});
