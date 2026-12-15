import { describe, expect, it } from "@jest/globals";

import { getPasswordResetEmailTemplate } from "./passwordReset/index.js";
import { getVerificationEmailTemplate } from "./verification/index.js";

describe("email template selectors", () => {
  it.each([
    ["en", "Reset your Gwent Forge password"],
    ["pl", "Zresetuj hasło do Gwent Forge"],
    ["it", "Reimposta la password di Gwent Forge"],
  ] as const)("selects the %s password reset template", (lang, subject) => {
    const template = getPasswordResetEmailTemplate(lang, {
      resetUrl: "https://example.test/reset?token=abc",
      year: 2026,
    });

    expect(template.subject).toBe(subject);
    expect(template.html).toContain(`<html lang="${lang}">`);
    expect(template.html).toContain(
      '<a\n                              href="https://example.test/reset?token=abc"',
    );
    expect(template.html).toContain("&copy; 2026 Gwent Forge");
  });

  it.each([
    ["en", "Verify your Gwent Forge email address"],
    ["pl", "Zweryfikuj swój adres email w Gwent Forge"],
    ["it", "Verifica il tuo indirizzo email su Gwent Forge"],
  ] as const)("selects the %s verification template", (lang, subject) => {
    const template = getVerificationEmailTemplate(lang, {
      verificationUrl: "https://example.test/verify?token=abc",
      year: 2026,
    });

    expect(template.subject).toBe(subject);
    expect(template.html).toContain(`<html lang="${lang}">`);
    expect(template.html).toContain(
      '<a\n                              href="https://example.test/verify?token=abc"',
    );
    expect(template.html).toContain("&copy; 2026 Gwent Forge");
  });
});
