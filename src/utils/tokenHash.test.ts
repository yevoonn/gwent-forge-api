import { describe, expect, it } from "@jest/globals";

import { hashToken } from "./tokenHash.js";

describe("hashToken", () => {
  it("returns a SHA-256 hex digest of the token", () => {
    expect(hashToken("token")).toBe(
      "3c469e9d6c5875d37a43f353d4f88e61fcf812c66eee3457465a40b0da4153e0",
    );
    expect(hashToken("token")).toHaveLength(64);
  });

  it("produces different hashes for different tokens", () => {
    expect(hashToken("first")).not.toBe(hashToken("second"));
  });
});
