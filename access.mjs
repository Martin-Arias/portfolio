import { createRemoteJWKSet, jwtVerify } from "jose";
const issuer = "https://sblackdog.cloudflareaccess.com";
const audience =
  "05a580f36a6b9261b0db497274af8d25e871e00795ccb04c161daed083311be9";
const keys = createRemoteJWKSet(new URL(issuer + "/cdn-cgi/access/certs"));
export async function authorized(request, verifier = keys) {
  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) return false;
  try {
    const { payload } = await jwtVerify(token, verifier, {
      issuer,
      audience,
      algorithms: ["RS256"],
      requiredClaims: ["exp", "iat", "sub", "email"],
      maxTokenAge: "8h",
    });
    return (
      payload.email === "arias95martin@gmail.com" && payload.type === "app"
    );
  } catch {
    return false;
  }
}
