import { Prisma } from "@prisma/client";
import { describe, expect, it } from "@jest/globals";

import ConflictError from "../errors/ConflictError.js";
import { mapPrismaError } from "./mapPrismaError.js";

function uniqueConstraintError(target: string[]): Prisma.PrismaClientKnownRequestError {
  return new Prisma.PrismaClientKnownRequestError("Unique constraint failed", {
    code: "P2002",
    clientVersion: "test",
    meta: { target },
  });
}

describe("mapPrismaError", () => {
  it("maps email and username unique constraints to conflict details", () => {
    const mapped = mapPrismaError(uniqueConstraintError(["email", "username"]));

    expect(mapped).toBeInstanceOf(ConflictError);
    expect(mapped).toMatchObject({
      code: "CONFLICT",
      details: [
        {
          field: "email",
          code: "EMAIL_ALREADY_EXISTS",
          message: "Email address is already in use",
        },
        {
          field: "username",
          code: "USERNAME_ALREADY_EXISTS",
          message: "Username is already in use",
        },
      ],
    });
  });

  it("does not map unknown unique constraints or unrelated errors", () => {
    expect(mapPrismaError(uniqueConstraintError(["providerAccountId"]))).toBe(
      null,
    );
    expect(mapPrismaError(new Error("failure"))).toBeNull();
    expect(
      mapPrismaError(
        new Prisma.PrismaClientKnownRequestError("Foreign key failed", {
          code: "P2003",
          clientVersion: "test",
        }),
      ),
    ).toBeNull();
  });
});
