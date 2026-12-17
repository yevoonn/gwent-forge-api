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

import { prisma } from "../../lib/prisma.js";
import AuthenticationError from "../../errors/AuthenticationError.js";
import ConflictError from "../../errors/ConflictError.js";
import { hashToken } from "../../utils/tokenHash.js";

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
  GOOGLE_OAUTH_STATE_MAX_AGE: "300",
};

const previousEnv = Object.fromEntries(
  Object.keys(testEnv).map((key) => [key, process.env[key]]),
);

const user = {
  id: 12,
  email: "player@example.com",
  username: "Player",
  passwordHash: "hashed-password",
  role: "USER",
  isEmailVerified: true,
  createdAt: new Date("2026-01-01T10:00:00.000Z"),
  updatedAt: new Date("2026-01-02T10:00:00.000Z"),
};

let service: typeof import("./service.js");
let hashPasswordMock: jest.MockedFunction<
  typeof import("../../utils/password.js").hashPassword
>;
let verifyPasswordMock: jest.MockedFunction<
  typeof import("../../utils/password.js").verifyPassword
>;
let sendVerificationEmailMock: jest.MockedFunction<
  typeof import("../../services/email/index.js").sendVerificationEmail
>;
let sendPasswordResetEmailMock: jest.MockedFunction<
  typeof import("../../services/email/index.js").sendPasswordResetEmail
>;
let generateAccessTokenMock: jest.MockedFunction<
  typeof import("../../utils/jwt.js").generateAccessToken
>;
let generateRefreshTokenMock: jest.MockedFunction<
  typeof import("../../utils/jwt.js").generateRefreshToken
>;
let verifyRefreshTokenMock: jest.MockedFunction<
  typeof import("../../utils/jwt.js").verifyRefreshToken
>;
let userFindFirstMock: jest.SpiedFunction<typeof prisma.user.findFirst>;
let userFindUniqueMock: jest.SpiedFunction<typeof prisma.user.findUnique>;
let userCreateMock: jest.SpiedFunction<typeof prisma.user.create>;
let userUpdateMock: jest.SpiedFunction<typeof prisma.user.update>;
let userSessionCreateMock: jest.SpiedFunction<
  typeof prisma.userSession.create
>;
let userSessionFindFirstMock: jest.SpiedFunction<
  typeof prisma.userSession.findFirst
>;
let userSessionUpdateMock: jest.SpiedFunction<
  typeof prisma.userSession.update
>;
let userSessionUpdateManyMock: jest.SpiedFunction<
  typeof prisma.userSession.updateMany
>;
let userOAuthAccountFindUniqueMock: jest.SpiedFunction<
  typeof prisma.userOAuthAccount.findUnique
>;
let emailVerificationFindUniqueMock: jest.SpiedFunction<
  typeof prisma.emailVerificationToken.findUnique
>;
let passwordResetFindUniqueMock: jest.SpiedFunction<
  typeof prisma.passwordResetToken.findUnique
>;
let passwordResetUpdateMock: jest.SpiedFunction<
  typeof prisma.passwordResetToken.update
>;
let transactionMock: jest.SpiedFunction<typeof prisma.$transaction>;

beforeAll(async () => {
  Object.assign(process.env, testEnv);

  jest.doMock("../../utils/password.js", () => ({
    hashPassword: jest.fn(),
    verifyPassword: jest.fn(),
  }));
  jest.doMock("../../services/email/index.js", () => ({
    sendPasswordResetEmail: jest.fn(),
    sendVerificationEmail: jest.fn(),
  }));
  jest.doMock("../../utils/jwt.js", () => ({
    generateAccessToken: jest.fn(() => "access-token"),
    generateRefreshToken: jest.fn(() => "refresh-token"),
    verifyRefreshToken: jest.fn(() => ({ sub: "12" })),
    parseJWTDuration: jest.fn(() => 60_000),
  }));
  jest.doMock("../../utils/emailVerificationToken.js", () => ({
    generateEmailVerificationToken: jest.fn(() => "verification-token"),
  }));

  const [password, email, jwt] = await Promise.all([
    import("../../utils/password.js"),
    import("../../services/email/index.js"),
    import("../../utils/jwt.js"),
  ]);
  service = await import("./service.js");

  hashPasswordMock = jest.mocked(password.hashPassword);
  verifyPasswordMock = jest.mocked(password.verifyPassword);
  sendVerificationEmailMock = jest.mocked(email.sendVerificationEmail);
  sendPasswordResetEmailMock = jest.mocked(email.sendPasswordResetEmail);
  generateAccessTokenMock = jest.mocked(jwt.generateAccessToken);
  generateRefreshTokenMock = jest.mocked(jwt.generateRefreshToken);
  verifyRefreshTokenMock = jest.mocked(jwt.verifyRefreshToken);
});

beforeEach(() => {
  userFindFirstMock = jest.spyOn(prisma.user, "findFirst");
  userFindUniqueMock = jest.spyOn(prisma.user, "findUnique");
  userCreateMock = jest.spyOn(prisma.user, "create");
  userUpdateMock = jest.spyOn(prisma.user, "update");
  userSessionCreateMock = jest.spyOn(prisma.userSession, "create");
  userSessionFindFirstMock = jest.spyOn(prisma.userSession, "findFirst");
  userSessionUpdateMock = jest.spyOn(prisma.userSession, "update");
  userSessionUpdateManyMock = jest.spyOn(prisma.userSession, "updateMany");
  userOAuthAccountFindUniqueMock = jest.spyOn(
    prisma.userOAuthAccount,
    "findUnique",
  );
  emailVerificationFindUniqueMock = jest.spyOn(
    prisma.emailVerificationToken,
    "findUnique",
  );
  passwordResetFindUniqueMock = jest.spyOn(
    prisma.passwordResetToken,
    "findUnique",
  );
  passwordResetUpdateMock = jest.spyOn(prisma.passwordResetToken, "update");
  transactionMock = jest.spyOn(prisma, "$transaction");

  hashPasswordMock.mockReset();
  hashPasswordMock.mockResolvedValue("hashed-password");
  verifyPasswordMock.mockReset();
  sendVerificationEmailMock.mockReset();
  sendPasswordResetEmailMock.mockReset();
  generateAccessTokenMock.mockReset();
  generateAccessTokenMock.mockReturnValue("access-token");
  generateRefreshTokenMock.mockReset();
  generateRefreshTokenMock.mockReturnValue("refresh-token");
  verifyRefreshTokenMock.mockReset();
  verifyRefreshTokenMock.mockReturnValue({ sub: "12" } as never);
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

describe("register", () => {
  it("creates a hashed account, verification token, and sends localized email", async () => {
    userFindFirstMock.mockResolvedValue(null);

    const tx = {
      user: { create: jest.fn().mockResolvedValue(user as never) },
      emailVerificationToken: {
        create: jest.fn().mockResolvedValue({ id: 1 } as never),
      },
    };

    transactionMock.mockImplementation(async (operation) => {
      const callback = operation as unknown as (
        transaction: typeof prisma,
      ) => Promise<unknown>;
      return callback(tx as never) as never;
    });

    await expect(
      service.register({
        email: "player@example.com",
        username: "Player",
        password: "password123",
        lang: "pl",
      }),
    ).resolves.toEqual({
      id: 12,
      email: "player@example.com",
      username: "Player",
      role: "USER",
      isEmailVerified: true,
      hasPassword: true,
    });

    expect(hashPasswordMock).toHaveBeenCalledWith("password123");
    expect(tx.user.create).toHaveBeenCalledWith({
      data: {
        email: "player@example.com",
        username: "Player",
        passwordHash: "hashed-password",
      },
    });
    expect(tx.emailVerificationToken.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 12,
        tokenHash: expect.any(String),
        expiresAt: expect.any(Date),
      }),
    });
    expect(sendVerificationEmailMock).toHaveBeenCalledWith({
      email: "player@example.com",
      token: "verification-token",
      lang: "pl",
    });
  });

  it("rejects an existing email without hashing or creating an account", async () => {
    userFindFirstMock.mockResolvedValue(user as never);

    await expect(
      service.register({
        email: "player@example.com",
        username: "Other",
        password: "password123",
        lang: "en",
      }),
    ).rejects.toBeInstanceOf(ConflictError);

    expect(hashPasswordMock).not.toHaveBeenCalled();
    expect(userCreateMock).not.toHaveBeenCalled();
  });
});

describe("login", () => {
  it("creates a session and returns public user data and tokens", async () => {
    userFindUniqueMock.mockResolvedValue(user as never);
    verifyPasswordMock.mockResolvedValue(true);
    userSessionCreateMock.mockResolvedValue({ id: 55 } as never);

    await expect(
      service.login({
        email: user.email,
        password: "password123",
      }),
    ).resolves.toEqual({
      user: {
        id: 12,
        email: "player@example.com",
        username: "Player",
        role: "USER",
        isEmailVerified: true,
        hasPassword: true,
      },
      accessToken: "access-token",
      refreshToken: "refresh-token",
    });

    expect(userSessionCreateMock).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 12,
        tokenHash: expect.any(String),
        expiresAt: expect.any(Date),
      }),
    });
  });

  it("uses the same authentication error for an invalid password", async () => {
    userFindUniqueMock.mockResolvedValue(user as never);
    verifyPasswordMock.mockResolvedValue(false);

    await expect(
      service.login({ email: user.email, password: "wrong-password" }),
    ).rejects.toBeInstanceOf(AuthenticationError);

    expect(userSessionCreateMock).not.toHaveBeenCalled();
  });

  it("rejects an unverified email before creating a session", async () => {
    userFindUniqueMock.mockResolvedValue({
      ...user,
      isEmailVerified: false,
    } as never);
    verifyPasswordMock.mockResolvedValue(true);

    await expect(
      service.login({ email: user.email, password: "password123" }),
    ).rejects.toMatchObject({ code: "EMAIL_NOT_VERIFIED" });

    expect(userSessionCreateMock).not.toHaveBeenCalled();
  });
});

describe("profile", () => {
  it("returns public user fields without the password hash", async () => {
    userFindUniqueMock.mockResolvedValue(user as never);

    await expect(service.getProfile(12)).resolves.toEqual({
      id: 12,
      email: "player@example.com",
      username: "Player",
      role: "USER",
      isEmailVerified: true,
      hasPassword: true,
    });
  });
});

describe("updateProfile", () => {
  it("updates a username and returns only public user fields", async () => {
    userFindFirstMock.mockResolvedValue(null);
    userUpdateMock.mockResolvedValue({
      ...user,
      username: "NewPlayer",
    } as never);

    await expect(
      service.updateProfile(12, { username: "NewPlayer" }),
    ).resolves.toEqual({
      id: 12,
      email: "player@example.com",
      username: "NewPlayer",
      role: "USER",
      isEmailVerified: true,
      hasPassword: true,
    });

    expect(userFindFirstMock).toHaveBeenCalledWith({
      where: {
        username: { equals: "NewPlayer", mode: "insensitive" },
        NOT: { id: 12 },
      },
    });
    expect(userUpdateMock).toHaveBeenCalledWith({
      where: { id: 12 },
      data: { username: "NewPlayer" },
    });
  });

  it("rejects a username that already belongs to another user", async () => {
    userFindFirstMock.mockResolvedValue({
      ...user,
      id: 24,
      username: "NewPlayer",
    } as never);

    await expect(
      service.updateProfile(12, { username: "NewPlayer" }),
    ).rejects.toMatchObject({
      code: "CONFLICT",
      details: [
        expect.objectContaining({
          field: "username",
          code: "USERNAME_ALREADY_EXISTS",
        }),
      ],
    });
    expect(userUpdateMock).not.toHaveBeenCalled();
  });
});

describe("resendVerification", () => {
  it("does not disclose or email when the account is missing or already verified", async () => {
    userFindUniqueMock.mockResolvedValueOnce(null).mockResolvedValueOnce({
      ...user,
      isEmailVerified: true,
    } as never);

    await expect(
      service.resendVerification({ email: user.email, lang: "en" }),
    ).resolves.toBeUndefined();
    await expect(
      service.resendVerification({ email: user.email, lang: "en" }),
    ).resolves.toBeUndefined();

    expect(transactionMock).not.toHaveBeenCalled();
    expect(sendVerificationEmailMock).not.toHaveBeenCalled();
  });

  it("invalidates old verification tokens and emails a new token", async () => {
    userFindUniqueMock.mockResolvedValue({
      ...user,
      isEmailVerified: false,
    } as never);

    const tx = {
      emailVerificationToken: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 } as never),
        create: jest.fn().mockResolvedValue({ id: 2 } as never),
      },
    };
    transactionMock.mockImplementation(async (operation) => {
      const callback = operation as unknown as (
        transaction: typeof prisma,
      ) => Promise<unknown>;
      return callback(tx as never) as never;
    });

    await service.resendVerification({ email: user.email, lang: "pl" });

    expect(tx.emailVerificationToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 12, usedAt: null },
      data: { usedAt: expect.any(Date) },
    });
    expect(tx.emailVerificationToken.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 12,
        tokenHash: hashToken("verification-token"),
        expiresAt: expect.any(Date),
      }),
    });
    expect(sendVerificationEmailMock).toHaveBeenCalledWith({
      email: user.email,
      token: "verification-token",
      lang: "pl",
    });
  });
});

describe("forgotPassword", () => {
  it("does not reveal whether an email address belongs to an account", async () => {
    userFindUniqueMock.mockResolvedValue(null);

    await expect(
      service.forgotPassword({ email: user.email, lang: "en" }),
    ).resolves.toBeUndefined();

    expect(transactionMock).not.toHaveBeenCalled();
    expect(sendPasswordResetEmailMock).not.toHaveBeenCalled();
  });

  it("invalidates prior reset tokens and sends a new reset email", async () => {
    userFindUniqueMock.mockResolvedValue(user as never);

    const tx = {
      passwordResetToken: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 } as never),
        create: jest.fn().mockResolvedValue({ id: 2 } as never),
      },
    };
    transactionMock.mockImplementation(async (operation) => {
      const callback = operation as unknown as (
        transaction: typeof prisma,
      ) => Promise<unknown>;
      return callback(tx as never) as never;
    });

    await service.forgotPassword({ email: user.email, lang: "it" });

    expect(tx.passwordResetToken.updateMany).toHaveBeenCalledWith({
      where: { userId: 12, usedAt: null },
      data: { usedAt: expect.any(Date) },
    });
    expect(tx.passwordResetToken.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        userId: 12,
        tokenHash: expect.any(String),
        expiresAt: expect.any(Date),
      }),
    });
    expect(sendPasswordResetEmailMock).toHaveBeenCalledWith({
      email: user.email,
      token: expect.any(String),
      lang: "it",
    });
  });
});

describe("resetPassword", () => {
  it("rejects missing, used, and expired reset tokens", async () => {
    passwordResetFindUniqueMock.mockResolvedValueOnce(null);

    await expect(
      service.resetPassword({ token: "missing", newPassword: "new-password" }),
    ).rejects.toMatchObject({ code: "INVALID_PASSWORD_RESET_TOKEN" });

    passwordResetFindUniqueMock.mockResolvedValueOnce({
      id: 3,
      userId: 12,
      usedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
    } as never);
    await expect(
      service.resetPassword({ token: "used", newPassword: "new-password" }),
    ).rejects.toMatchObject({ code: "PASSWORD_RESET_TOKEN_USED" });

    passwordResetFindUniqueMock.mockResolvedValueOnce({
      id: 4,
      userId: 12,
      usedAt: null,
      expiresAt: new Date("2000-01-01T00:00:00.000Z"),
    } as never);
    await expect(
      service.resetPassword({ token: "expired", newPassword: "new-password" }),
    ).rejects.toMatchObject({ code: "PASSWORD_RESET_TOKEN_EXPIRED" });

    expect(hashPasswordMock).not.toHaveBeenCalled();
    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("updates the password, consumes the token, and revokes active sessions", async () => {
    passwordResetFindUniqueMock.mockResolvedValue({
      id: 5,
      userId: 12,
      tokenHash: hashToken("valid-token"),
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    } as never);
    hashPasswordMock.mockResolvedValue("new-hashed-password");
    userUpdateMock.mockResolvedValue(user as never);
    passwordResetUpdateMock.mockResolvedValue({ id: 5 } as never);
    userSessionUpdateManyMock.mockResolvedValue({ count: 2 } as never);
    transactionMock.mockImplementation(async () => [] as never);

    await expect(
      service.resetPassword({
        token: "valid-token",
        newPassword: "new-password",
      }),
    ).resolves.toBeUndefined();

    expect(passwordResetFindUniqueMock).toHaveBeenCalledWith({
      where: { tokenHash: hashToken("valid-token") },
    });
    expect(hashPasswordMock).toHaveBeenCalledWith("new-password");
    expect(userUpdateMock).toHaveBeenCalledWith({
      where: { id: 12 },
      data: { passwordHash: "new-hashed-password" },
    });
    expect(passwordResetUpdateMock).toHaveBeenCalledWith({
      where: { id: 5 },
      data: { usedAt: expect.any(Date) },
    });
    expect(userSessionUpdateManyMock).toHaveBeenCalledWith({
      where: { userId: 12, revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(transactionMock).toHaveBeenCalledTimes(1);
  });
});

describe("verifyEmail", () => {
  it("rejects missing, used, and expired verification tokens", async () => {
    const findToken = jest.spyOn(prisma.emailVerificationToken, "findUnique");
    findToken.mockResolvedValueOnce(null);

    await expect(service.verifyEmail({ token: "missing" })).rejects.toMatchObject(
      { code: "INVALID_EMAIL_VERIFICATION_TOKEN" },
    );

    findToken.mockResolvedValueOnce({
      id: 6,
      userId: 12,
      usedAt: new Date(),
      expiresAt: new Date(Date.now() + 60_000),
      user,
    } as never);
    await expect(service.verifyEmail({ token: "used" })).rejects.toMatchObject({
      code: "EMAIL_VERIFICATION_TOKEN_USED",
    });

    findToken.mockResolvedValueOnce({
      id: 7,
      userId: 12,
      usedAt: null,
      expiresAt: new Date("2000-01-01T00:00:00.000Z"),
      user,
    } as never);
    await expect(
      service.verifyEmail({ token: "expired" }),
    ).rejects.toMatchObject({ code: "EMAIL_VERIFICATION_TOKEN_EXPIRED" });

    expect(transactionMock).not.toHaveBeenCalled();
  });

  it("consumes a valid token and marks the user's email as verified", async () => {
    const findToken = jest.spyOn(prisma.emailVerificationToken, "findUnique");
    findToken.mockResolvedValue({
      id: 8,
      userId: 12,
      usedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user,
    } as never);

    const tx = {
      emailVerificationToken: {
        update: jest.fn().mockResolvedValue({ id: 8 } as never),
      },
      user: {
        update: jest.fn().mockResolvedValue({
          ...user,
          isEmailVerified: true,
        } as never),
      },
    };
    transactionMock.mockImplementation(async (operation) => {
      const callback = operation as unknown as (
        transaction: typeof prisma,
      ) => Promise<unknown>;
      return callback(tx as never) as never;
    });

    await expect(
      service.verifyEmail({ token: "valid-verification-token" }),
    ).resolves.toEqual({
      id: 12,
      email: "player@example.com",
      username: "Player",
      role: "USER",
      isEmailVerified: true,
      hasPassword: true,
    });

    expect(findToken).toHaveBeenCalledWith({
      where: { tokenHash: hashToken("valid-verification-token") },
      include: { user: true },
    });
    expect(tx.emailVerificationToken.update).toHaveBeenCalledWith({
      where: { id: 8 },
      data: { usedAt: expect.any(Date) },
    });
    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: 12 },
      data: { isEmailVerified: true },
    });
  });

  describe("login negative branches", () => {
    it("returns the same authentication error when the account does not exist", async () => {
      userFindUniqueMock.mockResolvedValue(null);

      await expect(
        service.login({ email: "missing@example.com", password: "password123" }),
      ).rejects.toBeInstanceOf(AuthenticationError);

      expect(verifyPasswordMock).not.toHaveBeenCalled();
      expect(userSessionCreateMock).not.toHaveBeenCalled();
    });

    it("rejects OAuth-only accounts for password login", async () => {
      userFindUniqueMock.mockResolvedValue({
        ...user,
        passwordHash: null,
      } as never);

      await expect(
        service.login({ email: user.email, password: "password123" }),
      ).rejects.toBeInstanceOf(AuthenticationError);

      expect(verifyPasswordMock).not.toHaveBeenCalled();
      expect(userSessionCreateMock).not.toHaveBeenCalled();
    });
  });

  describe("loginWithGoogle", () => {
    const googleUser = {
      providerAccountId: "google-42",
      email: "player@example.com",
      emailVerified: true,
    };

    it("creates a session for an already linked Google account", async () => {
      userOAuthAccountFindUniqueMock.mockResolvedValue({
        id: 1,
        user,
      } as never);
      userSessionCreateMock.mockResolvedValue({ id: 55 } as never);

      await expect(service.loginWithGoogle(googleUser)).resolves.toMatchObject({
        accessToken: "access-token",
        refreshToken: "refresh-token",
      });

      expect(userOAuthAccountFindUniqueMock).toHaveBeenCalledWith({
        where: {
          provider_providerAccountId: {
            provider: "GOOGLE",
            providerAccountId: "google-42",
          },
        },
        include: { user: true },
      });
    });

    it("does not link Google to an existing local account", async () => {
      userOAuthAccountFindUniqueMock.mockResolvedValue(null);
      userFindUniqueMock.mockResolvedValue(user as never);

      await expect(service.loginWithGoogle(googleUser)).rejects.toMatchObject({
        code: "GOOGLE_ACCOUNT_NOT_LINKED",
      });

      expect(userCreateMock).not.toHaveBeenCalled();
      expect(userSessionCreateMock).not.toHaveBeenCalled();
    });

    it("creates and links a new OAuth-only user", async () => {
      userOAuthAccountFindUniqueMock.mockResolvedValue(null);
      userFindUniqueMock.mockResolvedValue(null);
      userCreateMock.mockResolvedValue({
        ...user,
        passwordHash: null,
      } as never);
      userSessionCreateMock.mockResolvedValue({ id: 55 } as never);

      await expect(service.loginWithGoogle(googleUser)).resolves.toMatchObject({
        accessToken: "access-token",
        refreshToken: "refresh-token",
      });

      expect(userCreateMock).toHaveBeenCalledWith({
        data: {
          email: googleUser.email,
          username: googleUser.email,
          passwordHash: null,
          isEmailVerified: true,
          oauthAccounts: {
            create: {
              provider: "GOOGLE",
              providerAccountId: "google-42",
            },
          },
        },
      });
    });
  });

  describe("refresh", () => {
    it("rejects refresh tokens that cannot be verified", async () => {
      verifyRefreshTokenMock.mockImplementation(() => {
        throw new Error("invalid signature");
      });

      await expect(service.refresh("invalid-refresh-token")).rejects.toMatchObject(
        { code: "INVALID_REFRESH_TOKEN" },
      );
      expect(userSessionFindFirstMock).not.toHaveBeenCalled();
    });

    it("rejects refresh tokens without an active matching session", async () => {
      verifyRefreshTokenMock.mockReturnValue({ sub: "12" } as never);
      userSessionFindFirstMock.mockResolvedValue(null);

      await expect(service.refresh("refresh-token")).rejects.toMatchObject({
        code: "INVALID_REFRESH_TOKEN",
      });
      expect(userFindUniqueMock).not.toHaveBeenCalled();
    });

    it("rotates the refresh session and issues a new access token", async () => {
      verifyRefreshTokenMock.mockReturnValue({ sub: "12" } as never);
      userSessionFindFirstMock.mockResolvedValue({
        id: 55,
        userId: 12,
      } as never);
      userFindUniqueMock.mockResolvedValue(user as never);
      generateRefreshTokenMock.mockReturnValue("rotated-refresh-token");
      generateAccessTokenMock.mockReturnValue("new-access-token");
      userSessionUpdateMock.mockResolvedValue({ id: 55 } as never);
      userSessionCreateMock.mockResolvedValue({ id: 56 } as never);
      transactionMock.mockImplementation(async () => [] as never);

      await expect(service.refresh("refresh-token")).resolves.toEqual({
        user: {
          id: 12,
          email: "player@example.com",
          username: "Player",
          role: "USER",
          isEmailVerified: true,
          hasPassword: true,
        },
        accessToken: "new-access-token",
        refreshToken: "rotated-refresh-token",
      });

      expect(userSessionUpdateMock).toHaveBeenCalledWith({
        where: { id: 55 },
        data: { revokedAt: expect.any(Date) },
      });
      expect(userSessionCreateMock).toHaveBeenCalledWith({
        data: expect.objectContaining({
          userId: 12,
          tokenHash: hashToken("rotated-refresh-token"),
          expiresAt: expect.any(Date),
        }),
      });
    });

    it("rejects a refresh token if the user no longer exists", async () => {
      verifyRefreshTokenMock.mockReturnValue({ sub: "12" } as never);
      userSessionFindFirstMock.mockResolvedValue({
        id: 55,
        userId: 12,
      } as never);
      userFindUniqueMock.mockResolvedValue(null);

      await expect(service.refresh("refresh-token")).rejects.toMatchObject({
        code: "INVALID_REFRESH_TOKEN",
      });
      expect(transactionMock).not.toHaveBeenCalled();
    });
  });

  describe("revokeRefreshToken", () => {
    it("revokes only active sessions matching the refresh token hash", async () => {
      userSessionUpdateManyMock.mockResolvedValue({ count: 1 } as never);

      await service.revokeRefreshToken("refresh-token");

      expect(userSessionUpdateManyMock).toHaveBeenCalledWith({
        where: {
          tokenHash: hashToken("refresh-token"),
          revokedAt: null,
        },
        data: { revokedAt: expect.any(Date) },
      });
    });
  });

  describe("changePassword", () => {
    it("requires the current password for password users", async () => {
      userFindUniqueMock.mockResolvedValue(user as never);

      await expect(
        service.changePassword(12, { newPassword: "new-password" }),
      ).rejects.toMatchObject({ code: "INVALID_CURRENT_PASSWORD" });
      expect(verifyPasswordMock).not.toHaveBeenCalled();
      expect(hashPasswordMock).not.toHaveBeenCalled();
    });

    it("rejects an incorrect current password", async () => {
      userFindUniqueMock.mockResolvedValue(user as never);
      verifyPasswordMock.mockResolvedValue(false);

      await expect(
        service.changePassword(12, {
          currentPassword: "wrong-password",
          newPassword: "new-password",
        }),
      ).rejects.toMatchObject({ code: "INVALID_CURRENT_PASSWORD" });
      expect(hashPasswordMock).not.toHaveBeenCalled();
    });

    it("allows OAuth-only users to set their first password and revokes sessions", async () => {
      userFindUniqueMock.mockResolvedValue({
        ...user,
        passwordHash: null,
      } as never);
      hashPasswordMock.mockResolvedValue("first-password-hash");
      userUpdateMock.mockResolvedValue(user as never);
      userSessionUpdateManyMock.mockResolvedValue({ count: 2 } as never);
      transactionMock.mockImplementation(async () => [] as never);

      await expect(
        service.changePassword(12, { newPassword: "new-password" }),
      ).resolves.toBeUndefined();

      expect(hashPasswordMock).toHaveBeenCalledWith("new-password");
      expect(userUpdateMock).toHaveBeenCalledWith({
        where: { id: 12 },
        data: { passwordHash: "first-password-hash" },
      });
      expect(userSessionUpdateManyMock).toHaveBeenCalledWith({
        where: { userId: 12, revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });

    it("changes a password for an existing password user and revokes sessions", async () => {
      userFindUniqueMock.mockResolvedValue(user as never);
      verifyPasswordMock.mockResolvedValue(true);
      hashPasswordMock.mockResolvedValue("changed-password-hash");
      userUpdateMock.mockResolvedValue(user as never);
      userSessionUpdateManyMock.mockResolvedValue({ count: 2 } as never);
      transactionMock.mockImplementation(async () => [] as never);

      await expect(
        service.changePassword(12, {
          currentPassword: "current-password",
          newPassword: "new-password",
        }),
      ).resolves.toBeUndefined();

      expect(verifyPasswordMock).toHaveBeenCalledWith(
        "current-password",
        "hashed-password",
      );
      expect(userUpdateMock).toHaveBeenCalledWith({
        where: { id: 12 },
        data: { passwordHash: "changed-password-hash" },
      });
      expect(userSessionUpdateManyMock).toHaveBeenCalledWith({
        where: { userId: 12, revokedAt: null },
        data: { revokedAt: expect.any(Date) },
      });
    });
  });
});
