import { describe, expect, it } from "@jest/globals";

import { generateGoogleOAuthState } from "./googleOAuthState.js";

describe("generateGoogleOAuthState", () => {
  it("returns a 64-character hexadecimal state value", () => {
    expect(generateGoogleOAuthState()).toMatch(/^[a-f0-9]{64}$/);
  });

  it("generates a fresh state value for each call", () => {
    expect(generateGoogleOAuthState()).not.toBe(generateGoogleOAuthState());
  });
});
