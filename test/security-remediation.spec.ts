import { env, createExecutionContext, waitOnExecutionContext } from "cloudflare:test";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { accessFixture } from "./fixtures/admin-auth";
import worker from "../src/index";
import { resetRateLimitStore } from "../src/rate-limit";
import { resetUpdateCheckForTests } from "../src/update-check";
import m0 from "../migrations/0000_initial_schema.sql";
import m1 from "../migrations/0001_link_management.sql";
import m2 from "../migrations/0002_advanced_features.sql";
import m3 from "../migrations/0003_lgpd_minimization.sql";
import m4 from "../migrations/0004_ab_testing.sql";
import m5 from "../migrations/0005_smart_routing.sql";
import m6 from "../migrations/0006_expired_redirect.sql";

const origin = "https://boltlink.example.com";
const sessionSecret = "dummy-password-session-secret";
const createBody = { slug: "guarded", targetUrl: "https://target.example.com/", redirectType: "301", password: " secret " };
const json = { "Content-Type": "application/json" };
const csrf = { Origin: origin, "X-BoltLink-CSRF": "1" };
const apiKey = "dummy-automation-key";

async function request(path: string, init?: RequestInit, bindings?: Partial<Env>) {
	const ctx = createExecutionContext();
	const response = await worker.fetch(new Request(path.startsWith("http") ? path : origin + path, init), {
		...env, PASSWORD_SESSION_SECRET: sessionSecret, API_KEY: apiKey, ...bindings,
	}, ctx);
	await waitOnExecutionContext(ctx);
	return response;
}

function api(path: string, method: string, body?: unknown, overrides?: Partial<Env>) {
	return request(path, {
		method,
		headers: { ...json, Authorization: `Bearer ${apiKey}` },
		body: body === undefined ? undefined : JSON.stringify(body),
	}, overrides);
}

beforeAll(async () => {
	for (const migration of [m0, m1, m2, m3, m4, m5, m6]) {
		for (const statement of migration.replace(/^\s*--.*$/gm, "").split(";").map((sql) => sql.trim()).filter(Boolean)) {
			await env.db_boltlink.prepare(statement).run();
		}
	}
});
beforeEach(async () => {
	resetRateLimitStore();
	await env.db_boltlink.prepare("DELETE FROM links").run();
	await env.db_boltlink.prepare("DELETE FROM link_groups").run();
});
afterEach(() => {
	vi.useRealTimers();
	vi.restoreAllMocks();
});

describe("Admin authentication and CSRF", () => {
	it.each(["localhost", "127.0.0.1", "[::1]"])("treats %s as untrusted without credentials", async (host) => {
		for (const path of ["/admin", "/admin.html", "/api", "/api/links"]) {
			expect((await request(`http://${host}${path}`)).status).toBe(401);
		}
		expect((await request("/api/links", { headers: { Host: host } })).status).toBe(401);
	});

	it("serves HTML only through authenticated Worker routes, with a restricted CSP", async () => {
		const fixture = await accessFixture();
		fixture.mockJwks();
		for (const path of ["/admin", "/admin/", "/admin.html", "/%61dmin.html", "/Admin.html", "/admin.html/"]) {
			const asset = await env.ASSETS.fetch(origin + path);
			expect(await asset.text(), path).not.toContain('id="link-form"');
		}
		const headers = { Cookie: `CF_Authorization=${fixture.token}` };
		for (const path of ["/admin", "/admin/", "/admin.html"]) {
			const response = await request(path, { headers }, fixture.bindings);
			expect(response.status, path).toBe(200);
			expect(response.headers.get("Content-Security-Policy")).toContain("script-src 'self'");
			expect(await response.text()).toContain('id="link-form"');
		}
		const missingExpiry = await accessFixture(false);
		expect((await request("/admin", { headers: { "Cf-Access-Jwt-Assertion": missingExpiry.token } }, fixture.bindings)).status).toBe(401);
	});

	it("rejects encoded path separators before auth or D1", async () => {
		const prepare = vi.spyOn(env.db_boltlink, "prepare");
		for (const path of ["/api%2Flinks", "/admin%2F..%2Fapi%2Flinks", "/api%5Clinks", "/api%252Flinks"]) {
			const response = await request(path, { headers: { Authorization: `Bearer ${apiKey}` } });
			expect(response.status, path).toBe(404);
		}
		expect(prepare).not.toHaveBeenCalled();
	});

	it("requires the marker and exact Origin for Access cookies and proxy assertions on every write method", async () => {
		const fixture = await accessFixture();
		fixture.mockJwks();
		const cookie = { Cookie: `CF_Authorization=${fixture.token}` };
		const assertion = { "Cf-Access-Jwt-Assertion": fixture.token };
		const body = JSON.stringify(createBody);
		const cases = [
			["POST", "/api/links", { ...cookie, "Content-Type": "application/x-www-form-urlencoded", Origin: "https://attacker.example.com" }, "password=ignored"],
			["POST", "/api/import/preview", { ...assertion, ...json, Origin: origin }, body],
			["POST", "/api/import/apply", { ...assertion, ...json, "X-BoltLink-CSRF": "1" }, body],
			["PUT", "/api/links/guarded", { ...cookie, ...json, ...csrf, Origin: "null" }, body],
			["PATCH", "/api/links/guarded", { ...assertion, ...json, ...csrf, Origin: "https://boltlink.example.com.attacker.example.com" }, body],
			["DELETE", "/api/links/guarded", { ...assertion, ...csrf, Origin: "http://boltlink.example.com" }, undefined],
		] as const;
		const prepare = vi.spyOn(env.db_boltlink, "prepare");
		for (const [method, path, headers, requestBody] of cases) {
			expect((await request(path, { method, headers, body: requestBody }, fixture.bindings)).status, method + " " + path).toBe(403);
		}
		expect(prepare).not.toHaveBeenCalled();
		prepare.mockRestore();
		expect((await request("/api/links", { method: "POST", headers: { ...cookie, ...csrf, ...json }, body }, fixture.bindings)).status).toBe(201);
		expect((await request("/api/links/guarded", { method: "DELETE", headers: { ...assertion, ...csrf } }, fixture.bindings)).status).toBe(200);
	});

	it("preserves explicit API keys and enforces JSON media type for writes with a body", async () => {
		const headers = { Authorization: `Bearer ${apiKey}` };
		expect((await request("/api/links", { method: "POST", headers, body: JSON.stringify(createBody) })).status).toBe(415);
		expect((await request("/api/links", { method: "POST", headers: { ...headers, ...json }, body: "[]" })).status).toBe(400);
		expect((await api("/api/links", "POST", createBody)).status).toBe(201);
		expect((await request("/admin", { headers })).status).toBe(401);
	});
});

describe("Password protection and legacy state", () => {
	it("normalizes creation, patch, export, unlock, session GET and restore to 302", async () => {
		const created = await api("/api/links", "POST", createBody);
		expect(created.status).toBe(201);
		expect((await created.json<any>()).link.redirect_type).toBe("302");
		// Emulate a row written by the published release, with its existing hash.
		await env.db_boltlink.prepare("UPDATE links SET redirect_type = '301' WHERE slug = 'guarded'").run();
		const exported = await api("/api/export", "GET");
		expect((await exported.json<any>()).links[0]).toMatchObject({ redirectType: "302", passwordProtected: true });
		const gate = await request("/guarded");
		expect(gate.status).toBe(200);
		expect(gate.headers.get("Cache-Control")).toBe("no-store");
		const unlock = await request("/guarded", { method: "POST", body: new URLSearchParams({ password: " secret " }) });
		expect(unlock.status).toBe(302);
		expect(unlock.headers.get("Cache-Control")).toBe("no-store");
		const cookie = unlock.headers.get("Set-Cookie")!.split(";")[0];
		const session = await request("/guarded", { headers: { Cookie: cookie } });
		expect(session.status).toBe(302);
		expect(session.headers.get("Cache-Control")).toBe("no-store");
		const badSession = await request("/guarded", { headers: { Cookie: cookie + ".extra" } });
		expect(badSession.status).toBe(200);

		const updated = await api("/api/links/guarded", "PATCH", { redirectType: "301" });
		expect((await updated.json<any>()).link.redirect_type).toBe("302");
		expect((await api("/api/links/guarded", "DELETE")).status).toBe(200);
		await env.db_boltlink.prepare("UPDATE links SET redirect_type = '301' WHERE slug = 'guarded'").run();
		expect((await api("/api/trash/guarded/restore", "POST")).status).toBe(200);
		expect(await env.db_boltlink.prepare("SELECT redirect_type FROM links WHERE slug = 'guarded'").first("redirect_type")).toBe("302");
		const removed = await api("/api/links/guarded", "PUT", { redirectType: "301", password: null });
		expect((await removed.json<any>()).link.redirect_type).toBe("301");
	});

	it("accepts a protected 301 from a legacy portability document and persists 302", async () => {
		const document = {
			format: "boltlink-portability", schemaVersion: 1, exportedAt: "2026-01-01T00:00:00.000Z", groups: [],
			links: [{ slug: "legacy-import", targetUrl: createBody.targetUrl, redirectType: "301", passwordProtected: true,
				tags: [], groupRef: null, disabled: false, goLiveAt: null, expiresAt: null }],
		};
		const response = await api("/api/import/apply", "POST", { document, replacementPasswords: { "legacy-import": "secret" } });
		expect(response.status, await response.clone().text()).toBe(200);
		expect(await env.db_boltlink.prepare("SELECT redirect_type FROM links WHERE slug = 'legacy-import'").first("redirect_type")).toBe("302");
	});

	it("accepts a legacy protected 301 with A/B and persists the effective 302", async () => {
		const document = {
			format: "boltlink-portability", schemaVersion: 1, exportedAt: "2026-01-01T00:00:00.000Z", groups: [],
			links: [{ slug: "legacy-ab", targetUrl: createBody.targetUrl, redirectType: "301", passwordProtected: true,
				tags: [], groupRef: null, disabled: false, goLiveAt: null, expiresAt: null,
				abTest: { enabled: true, variantBUrl: "https://target.example.com/b", weightB: 50 } }],
		};
		const response = await api("/api/import/apply", "POST", { document, replacementPasswords: { "legacy-ab": "secret" } });
		expect(response.status, await response.clone().text()).toBe(200);
		expect(await env.db_boltlink.prepare("SELECT redirect_type, ab_enabled FROM links WHERE slug = 'legacy-ab'").first()).toEqual({ redirect_type: "302", ab_enabled: 1 });
	});

	it("imports 100 protected links in one atomic batch and records only wall time", async () => {
		const links = Array.from({ length: 100 }, (_, index) => ({
			slug: `bulk-protected-${index}`,
			targetUrl: `https://target.example.com/bulk/${index}`,
			redirectType: "302" as const,
			tags: [],
			groupRef: null,
			disabled: false,
			goLiveAt: null,
			expiresAt: null,
			passwordProtected: true,
		}));
		const replacementPasswords = Object.fromEntries(
			links.map((link) => [link.slug, `bulk-password-${link.slug}`]),
		);
		const started = performance.now();
		const response = await api("/api/import/apply", "POST", {
			document: {
				format: "boltlink-portability",
				schemaVersion: 1,
				exportedAt: "2026-01-01T00:00:00.000Z",
				groups: [],
				links,
			},
			replacementPasswords,
		});
		const wallMs = performance.now() - started;
		expect(response.status, await response.clone().text()).toBe(200);
		expect(await env.db_boltlink.prepare("SELECT COUNT(1) AS n FROM links WHERE password_hash IS NOT NULL").first("n")).toBe(100);
		expect(await env.db_boltlink.prepare("SELECT COUNT(1) AS n FROM links WHERE redirect_type = '302'").first("n")).toBe(100);
		console.log(`BULK_PROTECTED_IMPORT wall_ms=${wallMs.toFixed(2)} rows=100 (CPU not measured in workerd local)`);
	}, 30_000);

	it("accepts a practical long password inside the 16 KiB public form bound", async () => {
		const password = "p".repeat(4_000);
		expect((await api("/api/links", "POST", { ...createBody, slug: "long-password", password })).status).toBe(201);
		const unlock = await request("/long-password", {
			method: "POST",
			body: new URLSearchParams({ password }),
		});
		expect(unlock.status).toBe(302);
	});

	it("refuses oversized streamed multipart bytes before reading a password or minting a session", async () => {
		expect((await api("/api/links", "POST", createBody)).status).toBe(201);
		for (let index = 0; index < 6; index += 1) {
			let chunks = 0;
			const body = new ReadableStream<Uint8Array>({
				pull(controller) {
					if (chunks++ === 17) controller.close();
					else controller.enqueue(new Uint8Array(65_536));
				},
			});
			const response = await request("/guarded", {
				method: "POST", body, headers: {
					"Content-Type": "multipart/form-data; boundary=dummy",
					...(index % 2 ? { "Content-Length": "1" } : {}),
				},
			});
			expect(response.status).toBe(413);
			expect(response.headers.get("Cache-Control")).toBe("no-store");
			expect(response.headers.get("Set-Cookie")).toBeNull();
		}
		const multipart = new FormData();
		multipart.set("password", "secret");
		expect((await request("/guarded", { method: "POST", body: multipart })).status).toBe(302);
	});

	it("limits password guesses per window and permits a new attempt after expiry", async () => {
		expect((await api("/api/links", "POST", { ...createBody, slug: "rate-guarded" })).status).toBe(201);
		vi.useFakeTimers({ toFake: ["Date"] });
		const now = new Date();
		const attempt = (password: string) => request("/rate-guarded", {
			method: "POST", body: new URLSearchParams({ password }),
		});
		for (let index = 0; index < 5; index += 1) expect((await attempt("wrong")).status).toBe(401);
		expect((await attempt("secret")).status).toBe(429);
		vi.setSystemTime(now.getTime() + 60_001);
		expect((await attempt("secret")).status).toBe(302);
	});
});

describe("D1 guards and bounded reads", () => {
	it.each(["POST", "PATCH", "DUPLICATE"])("prevents an orphan when a group disappears before a %s write", async (action) => {
		const id = await env.db_boltlink.prepare("INSERT INTO link_groups (name) VALUES ('Temporary') RETURNING id").first<number>("id");
		if (action !== "POST") {
			expect((await api("/api/links", "POST", { ...createBody, password: null })).status).toBe(201);
		}

		// A duplicate still holds a stale source snapshot if the source is moved
		// away and the group is deleted just before the duplicate INSERT.
		if (action === "DUPLICATE") {
			await env.db_boltlink.prepare("UPDATE links SET group_id = ? WHERE slug = 'guarded'").bind(id).run();
		}
		const database = env.db_boltlink;
		const handle = new Proxy(database, {
			get(target, key, receiver) {
				if (key !== "prepare") {
					const value = Reflect.get(target, key, receiver);
					return typeof value === "function" ? value.bind(target) : value;
				}
				return (sql: string) => {
					const stmt = target.prepare(sql);
					if (!/^(?:INSERT INTO links|UPDATE links)[\s\S]*EXISTS \(SELECT 1 FROM link_groups/.test(sql)) return stmt;
					return { bind: (...params: unknown[]) => ({ first: async () => {
						if (action === "DUPLICATE") await database.prepare("UPDATE links SET group_id = NULL WHERE slug = 'guarded'").run();
						await database.prepare("DELETE FROM link_groups WHERE id = ?").bind(id).run();
						return stmt.bind(...params).first();
					} }) };
				};
			},
		});
		const response = action === "DUPLICATE"
			? await api("/api/links/guarded/duplicate", "POST", undefined, { db_boltlink: handle })
			: await api(action === "PATCH" ? "/api/links/guarded" : "/api/links", action, { ...createBody, slug: undefined, groupId: id }, { db_boltlink: handle });
		expect(response.status).toBe(action === "PATCH" ? 409 : 404);
		expect(await database.prepare("SELECT COUNT(1) AS n FROM links WHERE group_id IS NOT NULL").first("n")).toBe(0);
	});

	it("serves the local preview without touching D1", async () => {
		const prepare = vi.spyOn(env.db_boltlink, "prepare");
		const response = await api('/api/preview?url=https%3A%2F%2Ftarget.example.com%2Farticle', "GET");
		expect(response.status).toBe(200);
		expect(await response.json<any>()).toMatchObject({
			preview: { domain: "target.example.com", remote: false, title: null, description: null, image: null },
		});
		expect(prepare).not.toHaveBeenCalled();
	});

	it("rejects LIKE patterns above the D1 50-byte ceiling", async () => {
		const long = "a".repeat(60);
		expect((await api(`/api/links?search=${long}`, "GET")).status).toBe(400);
		expect((await api(`/api/trash?search=${long}`, "GET")).status).toBe(400);
	});

	it("does not load export rows after the link count exceeds the limit", async () => {
		await env.db_boltlink.prepare(`WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x<101)
			INSERT INTO links (slug, target_url) SELECT 'export-' || x, 'https://target.example.com/' || x FROM n`).run();
		const batch = vi.spyOn(env.db_boltlink, "batch");
		const response = await api("/api/export", "GET");
		expect(response.status).toBe(413);
		expect((await response.json<any>()).code).toBe("TOO_MANY_LINKS");
		expect(batch).not.toHaveBeenCalled();
	});

	it("does not load export rows after the count exceeds the limit", async () => {
		await env.db_boltlink.prepare(`WITH RECURSIVE n(x) AS (VALUES(1) UNION ALL SELECT x+1 FROM n WHERE x<51)
			INSERT INTO link_groups (name) SELECT 'Group ' || x FROM n`).run();
		const batch = vi.spyOn(env.db_boltlink, "batch");
		const response = await api("/api/export", "GET");
		expect(response.status).toBe(413);
		expect((await response.json<any>()).code).toBe("TOO_MANY_GROUPS");
		expect(batch).not.toHaveBeenCalled();
	});

	it("searches literal percent, underscore and backslash in links and trash", async () => {
		for (const [slug, path] of [["literal", "/path_%\\thing"], ["other", "/pathXYthing"]]) {
			expect((await api("/api/links", "POST", { slug, targetUrl: "https://target.example.com" + path })).status).toBe(201);
		}
		const search = encodeURIComponent("path_%");
		expect((await (await api("/api/links?search=" + search, "GET")).json<any>()).links.map((row: { slug: string }) => row.slug)).toEqual(["literal"]);
		expect((await api("/api/links/literal", "DELETE")).status).toBe(200);
		expect((await (await api("/api/trash?search=" + search, "GET")).json<any>()).links.map((row: { slug: string }) => row.slug)).toEqual(["literal"]);
	});
});

describe("update notice endpoint", () => {
	const release = {
		tag_name: "v3.4.0",
		html_url: "https://github.com/vitorgfaustino/boltlink/releases/tag/v3.4.0",
		draft: false,
		prerelease: false,
	};
	const releaseResponse = () =>
		new Response(JSON.stringify(release), { status: 200, headers: { "content-type": "application/json" } });

	beforeEach(() => resetUpdateCheckForTests());

	it("rejects an unauthenticated request without calling GitHub", async () => {
		const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("unexpected upstream call"));
		try {
			const response = await request("/api/update-check");
			expect(response.status).toBe(401);
			expect(fetchSpy).not.toHaveBeenCalled();
		} finally {
			fetchSpy.mockRestore();
		}
	});

	it("returns the latest official release without forwarding the admin credential", async () => {
		const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(releaseResponse());
		try {
			const response = await request("/api/update-check", { headers: { Authorization: `Bearer ${apiKey}` } });
			expect(response.status).toBe(200);
			expect(response.headers.get("cache-control")).toBe("no-store");
			expect(await response.json()).toMatchObject({
				currentVersion: "3.3.0",
				latestVersion: "3.4.0",
				status: "update-available",
				releaseUrl: release.html_url,
			});
			expect(fetchSpy).toHaveBeenCalledTimes(1);
			const [url, init] = fetchSpy.mock.calls[0];
			expect(url).toBe("https://api.github.com/repos/vitorgfaustino/boltlink/releases/latest");
			const headers = new Headers(init?.headers);
			expect(headers.get("authorization")).toBeNull();
			expect(headers.get("accept")).toContain("application/vnd.github+json");
		} finally {
			fetchSpy.mockRestore();
		}
	});

	it("does not touch D1", async () => {
		const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(releaseResponse());
		const failingDb = new Proxy({}, {
			get() {
				throw new Error("D1 must not be used by the update check");
			},
		});
		try {
			const response = await request(
				"/api/update-check",
				{ headers: { Authorization: `Bearer ${apiKey}` } },
				{ db_boltlink: failingDb as never },
			);
			expect(response.status).toBe(200);
		} finally {
			fetchSpy.mockRestore();
		}
	});

	it("does not consult GitHub during a public redirect", async () => {
		const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("unexpected upstream call"));
		try {
			expect((await api("/api/links", "POST", { slug: "update-public", targetUrl: "https://target.example.com/ok" })).status).toBe(201);
			const response = await request("/update-public");
			expect(response.status).toBe(302);
			expect(fetchSpy).not.toHaveBeenCalled();
		} finally {
			fetchSpy.mockRestore();
		}
	});

	it("reuses the isolate cache for repeated button clicks", async () => {
		const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(releaseResponse());
		try {
			for (let index = 0; index < 3; index += 1) {
				expect((await request("/api/update-check", { headers: { Authorization: `Bearer ${apiKey}` } })).status).toBe(200);
			}
			expect(fetchSpy).toHaveBeenCalledTimes(1);
		} finally {
			fetchSpy.mockRestore();
		}
	});
});
