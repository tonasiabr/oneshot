// @vitest-environment node

import { afterEach, describe, expect, it, vi } from "vitest";
import {
	consumePublicRedirectBudget,
	getRateLimitStoreSizes,
	resetRateLimitStore,
} from "../src/rate-limit";

function request(ip: string) {
	return new Request("https://example.com/health", {
		headers: { "CF-Connecting-IP": ip },
	});
}

afterEach(() => {
	vi.useRealTimers();
	resetRateLimitStore();
});

describe("public redirect rate-limit saturation", () => {
	it("expires the window and then permits the same hashed identifier", async () => {
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date("2026-11-07T12:00:00.000Z"));
		const ip = "198.51.100.10";
		for (let index = 0; index < 120; index += 1) {
			expect(await consumePublicRedirectBudget(request(ip))).toBe(true);
		}
		expect(await consumePublicRedirectBudget(request(ip))).toBe(false);
		vi.setSystemTime(new Date("2026-11-07T12:00:60.001Z"));
		expect(await consumePublicRedirectBudget(request(ip))).toBe(true);
	});

	it("keeps the map bounded and evicts predictably at 4.096 entries", async () => {
		// Pin the window so a slow/loaded runner cannot cross a real minute boundary.
		vi.useFakeTimers({ toFake: ["Date"] });
		vi.setSystemTime(new Date("2026-11-07T12:00:00.000Z"));
		for (let index = 0; index < 4_100; index += 1) {
			const ip = `198.51.${Math.floor(index / 254)}.${index % 254}`;
			expect(await consumePublicRedirectBudget(request(ip))).toBe(true);
		}

		const sizes = getRateLimitStoreSizes();
		expect(sizes.redirect).toBeLessThanOrEqual(4_096);
		expect(sizes.redirect).toBeGreaterThan(0);
		// Saturation must not become a global denial for a new client.
		expect(await consumePublicRedirectBudget(request("203.0.113.250"))).toBe(true);
		expect(getRateLimitStoreSizes().redirect).toBeLessThanOrEqual(4_096);
	});
});
