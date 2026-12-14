import { describe, expect, it } from "@jest/globals";

import { generateEmailVerificationToken } from "./emailVerificationToken.js";

describe("generateEmailVerificationToken", () => {
  it("returns a 64-character hexadecimal token", () => {
    const token = generateEmailVerificationToken();

    expect(token).toMatch(/^[a-f0-9]{64}$/);
  });

  it("generates a fresh token for each call", () => {
    expect(generateEmailVerificationToken()).not.toBe(
      generateEmailVerificationToken(),
    );
  });
});
