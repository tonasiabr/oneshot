import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { vi } from "vitest";

const TEAM_DOMAIN = "https://boltlink-test.cloudflareaccess.com";
const POLICY_AUD = "boltlink-test";
let keys: ReturnType<typeof generateKeyPair> | undefined;

export async function accessFixture(withExpiry = true) {
	const { privateKey, publicKey } = await (keys ??= generateKeyPair("RS256", { extractable: true }));
	const jwk = { ...await exportJWK(publicKey), kid: "test", alg: "RS256" };
	const jwt = new SignJWT({ sub: "admin-test" })
		.setProtectedHeader({ alg: "RS256", kid: jwk.kid })
		.setIssuer(TEAM_DOMAIN)
		.setAudience(POLICY_AUD);
	if (withExpiry) jwt.setExpirationTime("5m");

	const token = await jwt.sign(privateKey);
	return {
		token,
		bindings: { TEAM_DOMAIN, POLICY_AUD },
		mockJwks() {
			return vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
				if (String(url) !== TEAM_DOMAIN + "/cdn-cgi/access/certs") {
					throw new Error("Unexpected Access fixture fetch");
				}
				return Response.json({ keys: [jwk] });
			});
		},
	};
}
