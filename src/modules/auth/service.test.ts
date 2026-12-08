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
let generateAccessTokenMock: jest.MockedFunction<
  typeof import("../../utils/jwt.js").generateAccessToken
>;
let generateRefreshTokenMock: jest.MockedFunction<
  typeof import("../../utils/jwt.js").generateRefreshToken
>;
let userFindFirstMock: jest.SpiedFunction<typeof prisma.user.findFirst>;
let userFindUniqueMock: jest.SpiedFunction<typeof prisma.user.findUnique>;
let userCreateMock: jest.SpiedFunction<typeof prisma.user.create>;
let userSessionCreateMock: jest.SpiedFunction<
  typeof prisma.userSession.create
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
  generateAccessTokenMock = jest.mocked(jwt.generateAccessToken);
  generateRefreshTokenMock = jest.mocked(jwt.generateRefreshToken);
});

beforeEach(() => {
  userFindFirstMock = jest.spyOn(prisma.user, "findFirst");
  userFindUniqueMock = jest.spyOn(prisma.user, "findUnique");
  userCreateMock = jest.spyOn(prisma.user, "create");
  userSessionCreateMock = jest.spyOn(prisma.userSession, "create");
  transactionMock = jest.spyOn(prisma, "$transaction");

  hashPasswordMock.mockReset();
  hashPasswordMock.mockResolvedValue("hashed-password");
  verifyPasswordMock.mockReset();
  sendVerificationEmailMock.mockReset();
  generateAccessTokenMock.mockReset();
  generateAccessTokenMock.mockReturnValue("access-token");
  generateRefreshTokenMock.mockReset();
  generateRefreshTokenMock.mockReturnValue("refresh-token");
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
