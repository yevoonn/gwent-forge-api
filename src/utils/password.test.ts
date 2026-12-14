import { describe, expect, it } from "@jest/globals";

import { hashPassword, verifyPassword } from "./password.js";

describe("password utilities", () => {
  it("hashes passwords in a format that verifies the original password", async () => {
    const password = "correct horse battery staple";
    const hash = await hashPassword(password);

    expect(hash).not.toBe(password);
    await expect(verifyPassword(password, hash)).resolves.toBe(true);
    await expect(verifyPassword("incorrect password", hash)).resolves.toBe(
      false,
    );
  });
});
