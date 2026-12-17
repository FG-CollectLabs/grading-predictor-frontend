import { describe, expect, it } from "vitest";
import { cleanToken } from "./api";

// A pasted admin token is cleaned before it's stored (Settings › API token).
describe("cleanToken", () => {
  it.each([
    ["abc123", "abc123"],
    ["  abc123\n", "abc123"],
    ["Bearer abc123", "abc123"],
    ["bearer abc123", "abc123"],
    ["ADMIN_API_TOKEN=abc123", "abc123"],
    ["export ADMIN_API_TOKEN=abc123", "abc123"],
    ['ADMIN_API_TOKEN="abc123"', "abc123"],
    ["'abc123'", "abc123"],
    ["", ""],
  ])("%j -> %j", (raw, want) => {
    expect(cleanToken(raw)).toBe(want);
  });
});
