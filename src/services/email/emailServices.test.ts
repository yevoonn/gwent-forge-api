import {
  afterAll,
  afterEach,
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
  FRONTEND_URL: "https://app.example.test",
  EMAIL_VERIFICATION_TOKEN_EXPIRES_IN: "1d",
  PASSWORD_RESET_TOKEN_EXPIRES_IN: "1h",
  RESEND_API_KEY: "test-resend-api-key",
  GOOGLE_CLIENT_ID: "test-google-client-id",
  GOOGLE_CLIENT_SECRET: "test-google-client-secret",
  GOOGLE_CALLBACK_URL: "https://app.example.test/auth/callback",
  GOOGLE_OAUTH_STATE_MAX_AGE: "300s",
};

const previousEnv = Object.fromEntries(
  Object.keys(testEnv).map((key) => [key, process.env[key]]),
);

const resendSendMock = jest.fn<
  (
    payload: Record<string, unknown>,
  ) => Promise<{
    data: { id: string } | null;
    error: { message: string } | null;
  }>
>();

let sendVerificationEmail: typeof import("./verificationEmail.js").sendVerificationEmail;
let sendPasswordResetEmail: typeof import("./passwordResetEmail.js").sendPasswordResetEmail;

beforeAll(async () => {
  Object.assign(process.env, testEnv);

  jest.doMock("resend", () => ({
    Resend: jest.fn(() => ({
      emails: { send: resendSendMock },
    })),
  }));

  const [verification, passwordReset] = await Promise.all([
    import("./verificationEmail.js"),
    import("./passwordResetEmail.js"),
  ]);
  sendVerificationEmail = verification.sendVerificationEmail;
  sendPasswordResetEmail = passwordReset.sendPasswordResetEmail;
});

beforeEach(() => {
  resendSendMock.mockReset();
  jest.spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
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

describe("sendVerificationEmail", () => {
  it("sends a localized message with an encoded verification token", async () => {
    resendSendMock.mockResolvedValue({
      data: { id: "email-123" },
      error: null,
    });

    await expect(
      sendVerificationEmail({
        email: "player@example.com",
        token: "token with&symbols",
        lang: "pl",
      }),
    ).resolves.toBeUndefined();

    expect(resendSendMock).toHaveBeenCalledWith(
      expect.objectContaining({
        from: "Gwent Forge <noreply@gwentforge.com>",
        to: "player@example.com",
        subject: "Zweryfikuj swój adres email w Gwent Forge",
        html: expect.stringContaining(
          "https://app.example.test/verify-email?token=token%20with%26symbols",
        ),
      }),
    );
  });

  it("throws a clear error if Resend reports a failure", async () => {
    resendSendMock.mockResolvedValue({
      data: null,
      error: { message: "provider unavailable" },
    });

    await expect(
      sendVerificationEmail({
        email: "player@example.com",
        token: "token",
        lang: "en",
      }),
    ).rejects.toThrow(
      "Failed to send verification email: provider unavailable",
    );
  });
});

describe("sendPasswordResetEmail", () => {
  it("sends a localized message with an encoded reset token", async () => {
    resendSendMock.mockResolvedValue({
      data: { id: "email-456" },
      error: null,
    });

    await expect(
      sendPasswordResetEmail({
        email: "player@example.com",
        token: "reset/token?value",
        lang: "it",
      }),
    ).resolves.toBeUndefined();

    expect(resendSendMock).toHaveBeenCalledWith(
      expect.objectContaining({
        from: "Gwent Forge <noreply@gwentforge.com>",
        to: "player@example.com",
        subject: "Reimposta la password di Gwent Forge",
        html: expect.stringContaining(
          "https://app.example.test/reset-password?token=reset%2Ftoken%3Fvalue",
        ),
      }),
    );
  });

  it("throws a clear error if Resend reports a failure", async () => {
    resendSendMock.mockResolvedValue({
      data: null,
      error: { message: "provider unavailable" },
    });

    await expect(
      sendPasswordResetEmail({
        email: "player@example.com",
        token: "token",
        lang: "en",
      }),
    ).rejects.toThrow(
      "Failed to send password reset email: provider unavailable",
    );
  });
});
