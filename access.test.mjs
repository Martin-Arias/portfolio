import { authorized } from "./access.mjs";
import { SignJWT, generateKeyPair } from "jose";
import assert from "node:assert/strict";
const { publicKey, privateKey } = await generateKeyPair("RS256");
const now = Math.floor(Date.now() / 1000);
const app = {
  type: "app",
  email: "arias95martin@gmail.com",
  sub: "test",
  aud: ["05a580f36a6b9261b0db497274af8d25e871e00795ccb04c161daed083311be9"],
  iss: "https://sblackdog.cloudflareaccess.com",
  iat: now,
  exp: now + 28800,
};
for (const change of [
  {},
  { email: "unknown@example.org" },
  { iss: "https://example.org" },
  { aud: "other" },
  { exp: now - 1 },
  { iat: now - 29000 },
  { type: "org" },
]) {
  const token = await new SignJWT({ ...app, ...change })
    .setProtectedHeader({ alg: "RS256" })
    .sign(privateKey);
  assert.equal(
    await authorized(
      new Request("https://armartin.dev/admin/", {
        headers: { "Cf-Access-Jwt-Assertion": token },
      }),
      publicKey,
    ),
    !Object.keys(change).length,
  );
}
assert.equal(
  await authorized(
    new Request("https://armartin.dev/admin/api", {
      headers: { Authorization: "Bearer invalid" },
    }),
  ),
  false,
);
