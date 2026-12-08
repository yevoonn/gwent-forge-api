import { describe, expect, it } from "@jest/globals";

import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  updateProfileSchema,
  verifyEmailSchema,
} from "./validationSchemas.js";

describe("registerSchema", () => {
  it("normalizes email and username and defaults the email language", () => {
    expect(
      registerSchema.parse({
        email: "  PLAYER@EXAMPLE.COM ",
        username: " Player ",
        password: "password123",
      }),
    ).toEqual({
      email: "player@example.com",
      username: "Player",
      password: "password123",
      lang: "en",
    });
  });

  it("rejects invalid email, short usernames, and short passwords", () => {
    expect(
      registerSchema.safeParse({
        email: "invalid",
        username: "ab",
        password: "short",
      }).success,
    ).toBe(false);
  });
});

describe("credential and token schemas", () => {
  it("normalizes login, resend, and forgot-password email addresses", () => {
    const body = { email: " PLAYER@EXAMPLE.COM ", password: "password123" };
    expect(loginSchema.parse(body)).toMatchObject({
      email: "player@example.com",
    });
    expect(resendVerificationSchema.parse({ email: body.email })).toEqual({
      email: "player@example.com",
      lang: "en",
    });
    expect(forgotPasswordSchema.parse({ email: body.email })).toEqual({
      email: "player@example.com",
      lang: "en",
    });
  });

  it("trims verification and reset tokens and rejects short new passwords", () => {
    expect(verifyEmailSchema.parse({ token: " token " })).toEqual({
      token: "token",
    });
    expect(
      resetPasswordSchema.parse({
        token: " token ",
        newPassword: "password123",
      }),
    ).toEqual({ token: "token", newPassword: "password123" });
    expect(
      resetPasswordSchema.safeParse({
        token: "token",
        newPassword: "short",
      }).success,
    ).toBe(false);
  });
});

describe("profile and password schemas", () => {
  it("trims a valid username", () => {
    expect(updateProfileSchema.parse({ username: "  NewName " })).toEqual({
      username: "NewName",
    });
  });

  it("allows an optional current password but requires a valid new password", () => {
    expect(changePasswordSchema.parse({ newPassword: "password123" })).toEqual({
      newPassword: "password123",
    });
    expect(
      changePasswordSchema.safeParse({
        currentPassword: "",
        newPassword: "password123",
      }).success,
    ).toBe(false);
    expect(
      changePasswordSchema.safeParse({ newPassword: "short" }).success,
    ).toBe(false);
  });
});
