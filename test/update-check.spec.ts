// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	checkForUpdates,
	compareSemver,
	parseLatestRelease,
	parseSemver,
	resetUpdateCheckForTests,
} from "../src/update-check";

const NOW = Date.parse("2026-11-07T12:00:00.000Z");
const CURRENT = "3.3.0";

let now = NOW;
const clock = () => now;

function release(version: string, overrides: Record<string, unknown> = {}) {
	return {
		tag_name: `v${version}`,
		html_url: `https://github.com/vitorgfaustino/boltlink/releases/tag/v${version}`,
		draft: false,
		prerelease: false,
		published_at: "2026-11-01T00:00:00.000Z",
		...overrides,
	};
}

function jsonResponse(body: unknown, status = 200, headers: Record<string, string> = {}) {
	return new Response(typeof body === "string" ? body : JSON.stringify(body), {
		status,
		headers: { "content-type": "application/json", ...headers },
	});
}

function check(fetchImpl: typeof fetch, currentVersion = CURRENT) {
	return checkForUpdates({ currentVersion, fetchImpl, now: clock });
}

beforeEach(() => {
	resetUpdateCheckForTests();
	now = NOW;
});

describe("update check: version comparison", () => {
	it("reports up-to-date when the installed version equals the latest release", async () => {
		const result = await check(vi.fn(async () => jsonResponse(release("3.3.0"))));
		expect(result).toMatchObject({
			currentVersion: "3.3.0",
			latestVersion: "3.3.0",
			status: "up-to-date",
			releaseUrl: "https://github.com/vitorgfaustino/boltlink/releases/tag/v3.3.0",
		});
	});

	it("reports update-available when the remote release is higher", async () => {
		const result = await check(vi.fn(async () => jsonResponse(release("3.4.0"))));
		expect(result.status).toBe("update-available");
		expect(result.latestVersion).toBe("3.4.0");
	});

	it("reports ahead when the installed version is higher than the latest release", async () => {
		const result = await check(vi.fn(async () => jsonResponse(release("3.2.1"))));
		expect(result.status).toBe("ahead");
		expect(result.latestVersion).toBe("3.2.1");
	});

	it("compares 3.10.0 above 3.9.0 and below 3.10.1", async () => {
		expect(compareSemver(parseSemver("3.10.0")!, parseSemver("3.9.0")!)).toBe(1);
		expect(compareSemver(parseSemver("3.9.0")!, parseSemver("3.10.0")!)).toBe(-1);
		expect(compareSemver(parseSemver("3.10.0")!, parseSemver("3.10.0")!)).toBe(0);
		expect((await check(vi.fn(async () => jsonResponse(release("3.10.0"))), "3.9.0")).status).toBe("update-available");
		resetUpdateCheckForTests();
		expect((await check(vi.fn(async () => jsonResponse(release("3.9.0"))), "3.10.0")).status).toBe("ahead");
	});

	it("does not use published_at to decide that a version is newer", async () => {
		const result = await check(
			vi.fn(async () => jsonResponse(release("3.2.1", { published_at: "2030-01-01T00:00:00.000Z" }))),
		);
		expect(result.status).toBe("ahead");
	});
});

describe("update check: upstream failures", () => {
	it("returns unavailable on 404", async () => {
		const result = await check(vi.fn(async () => new Response("not found", { status: 404 })));
		expect(result.status).toBe("unavailable");
		expect(result.latestVersion).toBeNull();
		expect(result.releaseUrl).toBeNull();
	});

	it("backs off on 403/429 and does not refetch inside the retry window", async () => {
		const fetchMock = vi.fn(async () => new Response("rate limited", { status: 429, headers: { "retry-after": "60" } }));
		expect((await check(fetchMock)).status).toBe("unavailable");
		expect(fetchMock).toHaveBeenCalledTimes(1);

		now = NOW + 30_000;
		expect((await check(fetchMock)).status).toBe("unavailable");
		expect(fetchMock).toHaveBeenCalledTimes(1);

		now = NOW + 61_000;
		await check(fetchMock);
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	it("returns unavailable when the request times out or the network fails", async () => {
		const timeout = await check(vi.fn(async () => {
			throw new DOMException("The operation timed out", "TimeoutError");
		}));
		expect(timeout.status).toBe("unavailable");
		resetUpdateCheckForTests();
		const network = await check(vi.fn(async () => {
			throw new TypeError("fetch failed");
		}));
		expect(network.status).toBe("unavailable");
	});

	it("returns unavailable for invalid JSON, wrong content type and oversized bodies", async () => {
		expect((await check(vi.fn(async () => jsonResponse("{not json")))).status).toBe("unavailable");
		resetUpdateCheckForTests();
		expect((await check(vi.fn(async () => jsonResponse(release("3.4.0"), 200, { "content-type": "text/html" })))).status).toBe("unavailable");
		resetUpdateCheckForTests();
		const huge = new Response("x".repeat(70 * 1024), { headers: { "content-type": "application/json" } });
		expect((await check(vi.fn(async () => huge))).status).toBe("unavailable");
		resetUpdateCheckForTests();
		expect((await check(vi.fn(async () => new Response("", { status: 302, headers: { location: "https://evil.example" } })))).status).toBe("unavailable");
	});

	it("rejects drafts, prereleases, malformed tags and non-official URLs", () => {
		expect(parseLatestRelease(release("3.4.0", { draft: true }), CURRENT, NOW)).toBeNull();
		expect(parseLatestRelease(release("3.4.0", { prerelease: true }), CURRENT, NOW)).toBeNull();
		expect(parseLatestRelease({ ...release("3.4.0"), tag_name: "v3.4.0-beta.1" }, CURRENT, NOW)).toBeNull();
		expect(parseLatestRelease({ ...release("3.4.0"), tag_name: "v3.4" }, CURRENT, NOW)).toBeNull();
		expect(parseLatestRelease({ ...release("3.4.0"), tag_name: "v03.4.0" }, CURRENT, NOW)).toBeNull();
		expect(parseLatestRelease({ ...release("3.4.0"), html_url: "https://evil.example/v3.4.0" }, CURRENT, NOW)).toBeNull();
		expect(parseLatestRelease({ ...release("3.4.0"), html_url: "https://github.com/other/repo/releases/tag/v3.4.0" }, CURRENT, NOW)).toBeNull();
		expect(parseLatestRelease({ ...release("3.4.0"), html_url: "http://github.com/vitorgfaustino/boltlink/releases/tag/v3.4.0" }, CURRENT, NOW)).toBeNull();
		expect(parseLatestRelease({ ...release("3.4.0"), html_url: "https://github.com/vitorgfaustino/boltlink/releases/tag/v9.9.9" }, CURRENT, NOW)).toBeNull();
		expect(parseLatestRelease({ ...release("3.4.0"), html_url: "https://github.com/vitorgfaustino/boltlink/releases/tag/v3.4.0?x=1" }, CURRENT, NOW)).toBeNull();
	});
});

describe("update check: cache and coalescing", () => {
	it("serves the six-hour cache and refetches after it expires", async () => {
		const fetchMock = vi.fn(async () => jsonResponse(release("3.3.0")));
		const first = await check(fetchMock);
		now = NOW + 60 * 60 * 1000;
		const cached = await check(fetchMock);
		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(cached).toEqual(first);

		now = NOW + 6 * 60 * 60 * 1000 + 1;
		await check(fetchMock);
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	it("coalesces parallel clicks into one upstream request", async () => {
		let resolveFetch!: (response: Response) => void;
		const fetchMock = vi.fn(() => new Promise<Response>((resolve) => {
			resolveFetch = resolve;
		}));
		const first = check(fetchMock);
		const second = check(fetchMock);
		expect(fetchMock).toHaveBeenCalledTimes(1);
		resolveFetch(jsonResponse(release("3.4.0")));
		const [a, b] = await Promise.all([first, second]);
		expect(a.status).toBe("update-available");
		expect(b).toEqual(a);
		expect(fetchMock).toHaveBeenCalledTimes(1);
	});

	it("does not cache an invalid runtime version as a successful check", async () => {
		const fetchMock = vi.fn(async () => jsonResponse(release("3.4.0")));
		const result = await check(fetchMock, "not-a-version");
		expect(result.status).toBe("unavailable");
		expect(fetchMock).not.toHaveBeenCalled();
	});
});
