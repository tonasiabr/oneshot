// @vitest-environment node

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import vm from "node:vm";
import { describe, expect, it } from "vitest";

type UpdatesApi = {
	OFFICIAL_UPDATE_DOCS: string;
	isOfficialReleaseUrl: (value: unknown) => boolean;
	normalizeVersion: (value: unknown) => string | null;
	showsIndicator: (status: string) => boolean;
	stateCopy: (status: string, latest: unknown) => string;
	sanitizeResult: (payload: unknown) => Record<string, unknown> | null;
	mount: (options: unknown) => unknown;
};

function load() {
	const source = readFileSync(resolve(process.cwd(), "public/updates-ui.js"), "utf8");
	const sandbox = { window: {} as { BoltLinkUpdates?: UpdatesApi }, URL, console };
	vm.createContext(sandbox);
	vm.runInContext(source, sandbox);
	return { api: sandbox.window.BoltLinkUpdates!, source };
}

const validResult = {
	status: "update-available",
	currentVersion: "3.3.0",
	latestVersion: "3.4.0",
	releaseUrl: "https://github.com/vitorgfaustino/boltlink/releases/tag/v3.4.0",
};

describe("update notice UI helpers", () => {
	it("accepts only the official release URL shape", () => {
		const { api } = load();
		expect(api.isOfficialReleaseUrl(validResult.releaseUrl)).toBe(true);
		for (const invalid of [
			"https://evil.example/vitorgfaustino/boltlink/releases/tag/v3.4.0",
			"https://github.com/other/repo/releases/tag/v3.4.0",
			"http://github.com/vitorgfaustino/boltlink/releases/tag/v3.4.0",
			"https://github.com:443/vitorgfaustino/boltlink/releases/tag/v3.4.0",
			"https://github.com/vitorgfaustino/boltlink/releases/tag/v3.4.0?x=1",
			"https://github.com/vitorgfaustino/boltlink/releases/tag/v3.4.0#top",
			"not a url",
			null,
		]) {
			expect(api.isOfficialReleaseUrl(invalid)).toBe(false);
		}
	});

	it("normalizes only strict three-part versions", () => {
		const { api } = load();
		expect(api.normalizeVersion("v3.3.0")).toBe("3.3.0");
		expect(api.normalizeVersion("3.10.0")).toBe("3.10.0");
		for (const invalid of ["3.3", "3.3.0.1", "v03.3.0", "3.3.0-beta", "", null, 42]) {
			expect(api.normalizeVersion(invalid)).toBeNull();
		}
	});

	it("describes every state without claiming a false update", () => {
		const { api } = load();
		expect(api.stateCopy("up-to-date", "3.3.0")).toContain("mais recente");
		expect(api.stateCopy("update-available", "3.4.0")).toContain("v3.4.0");
		expect(api.stateCopy("ahead", "3.2.1")).toBe(
			"Esta instalação utiliza uma versão candidata ou posterior à última release estável.",
		);
		expect(api.stateCopy("unavailable", null)).toContain("Não foi possível");
	});

	it("shows the footer indicator only for a newer stable release", () => {
		const { api } = load();
		expect(api.showsIndicator("update-available")).toBe(true);
		for (const status of ["up-to-date", "ahead", "unavailable"]) {
			expect(api.showsIndicator(status)).toBe(false);
		}
	});

	it("rejects an invalid payload instead of rendering it", () => {
		const { api } = load();
		expect(api.sanitizeResult(validResult)).toMatchObject({ status: "update-available", latestVersion: "3.4.0" });
		expect(api.sanitizeResult({ ...validResult, status: "published" })).toBeNull();
		expect(api.sanitizeResult({ ...validResult, currentVersion: "dev" })).toBeNull();
		expect(api.sanitizeResult({ ...validResult, latestVersion: "x" })).toBeNull();
		expect(api.sanitizeResult({ ...validResult, releaseUrl: "https://evil.example/x" })).toBeNull();
		expect(api.sanitizeResult({ ...validResult, latestVersion: null })).toBeNull();
		expect(api.sanitizeResult({ status: "unavailable", currentVersion: "3.3.0", latestVersion: null, releaseUrl: null })).toMatchObject({
			status: "unavailable",
			latestVersion: null,
		});
	});
});

describe("update notice wiring", () => {
	it("renders with textContent and never injects upstream HTML", () => {
		const { source } = load();
		expect(source).not.toContain("innerHTML");
		expect(source).not.toContain("insertAdjacentHTML");
		expect(source).toContain("textContent");
		expect(source).not.toContain("api.github.com");
		expect(source).toContain('"/api/update-check"');
	});

	it("keeps the version in the footer once and opens the shared offcanvas", () => {
		const html = readFileSync(resolve(process.cwd(), "public/admin.html"), "utf8");
		expect(html).toContain('id="updates-open"');
		expect(html).toContain('id="updates-drawer"');
		expect(html).toContain('id="updates-drawer-backdrop"');
		expect(html).toContain('id="updates-check"');
		expect(html).toContain('id="updates-release"');
		expect(html).toContain('id="updates-howto"');
		expect((html.match(/id="app-version"/g) ?? []).length).toBe(1);
		expect(html).toContain('class="footer-group footer-product"');
		expect(html).toContain('class="footer-group footer-meta"');
		expect(html).toContain('class="footer-author"');
		expect(html).toContain('title="America/Sao_Paulo"');
		expect(html).toContain('data-timezone="America/Sao_Paulo"');
		expect(html).toContain('aria-label="Fuso horário: America/Sao_Paulo"');
		expect(html).toContain('>São Paulo</span>');
		expect(html).not.toContain("Fuso: America/Sao_Paulo");
		expect(html).not.toContain('id="updates-panel"');
		expect(html).not.toContain('id="updates-details"');
		expect(html).not.toContain('id="updates-summary"');
		expect(html).toContain("A atualização é realizada pelo operador");
		const script = readFileSync(resolve(process.cwd(), "public/admin.js"), "utf8");
		for (const symbol of ["openUpdatesDrawer", "closeUpdatesDrawer", "updatesController", "updatesOpenButton"]) {
			expect(script).toContain(symbol);
		}
	});

	it("checks the official endpoint once automatically and never polls", () => {
		const { source } = load();
		expect(source.match(/void runCheck\(\{ silent: true \}\)/g)?.length).toBe(1);
		expect(source).not.toContain("setInterval");
		expect(source).not.toContain("setTimeout");
		expect(source).toContain("if (inFlight) return inFlight");
	});

	it("only reads the fixed internal endpoint and the official documentation link", () => {
		const { api } = load();
		expect(api.OFFICIAL_UPDATE_DOCS).toBe("https://github.com/vitorgfaustino/boltlink/blob/main/docs/upgrading.md");
		const source = readFileSync(resolve(process.cwd(), "public/updates-ui.js"), "utf8");
		expect(source).not.toMatch(/api\.github\.com|githubusercontent|Authorization|token/i);
	});

	it("formats the IANA timezone as a friendly label without losing the original", () => {
		const source = readFileSync(resolve(process.cwd(), "public/admin.js"), "utf8");
		const start = source.indexOf("function formatTimeZoneLabel(");
		const end = source.indexOf("\nfunction ", start + 1);
		expect(start).toBeGreaterThan(-1);
		const sandbox: { formatTimeZoneLabel?: (zone: string) => string } = {};
		vm.createContext(sandbox);
		vm.runInContext(source.slice(start, end < 0 ? source.length : end), sandbox);
		const format = sandbox.formatTimeZoneLabel!;
		expect(format("America/Sao_Paulo")).toBe("São Paulo");
		expect(format("Europe/Lisbon")).toBe("Lisboa");
		expect(format("America/Argentina/Buenos_Aires")).toBe("Buenos Aires");
		expect(format("Asia/Kathmandu")).toBe("Kathmandu");
		expect(format("UTC")).toBe("UTC");
		expect(format("")).toBe("");
		expect(source).toContain("appTimeZone = payload.timezone");
		expect(source).toContain("footerTimezone.title = appTimeZone");
		expect(source).toContain("footerTimezone.dataset.timezone = appTimeZone");
	});

	it("uses the shared drawer shell and theme variables only", () => {
		const css = readFileSync(resolve(process.cwd(), "public/admin.css"), "utf8");
		expect(css).toContain(".updates-drawer-backdrop {");
		expect(css).toContain(".updates-drawer {");
		expect(css).toContain(".updates-drawer-header {");
		expect(css).toContain(".updates-drawer-body {");
		expect(css).toContain("width: min(30rem, 100%)");
		expect(css).toMatch(/\.app-footer \{[^}]*display: flex;[^}]*flex-wrap: wrap;[^}]*gap: 12px 32px;/s);
		expect(css).toMatch(/\.footer-group \{[^}]*display: flex;[^}]*flex-wrap: wrap;[^}]*gap: 8px 12px;/s);
		expect(css).toMatch(/@media \(max-width: 720px\) \{[\s\S]*?\.app-footer \{[^}]*flex-direction: column;/);
		const start = css.indexOf(".footer-version {");
		const end = css.indexOf(".app-footer {", start);
		expect(start).toBeGreaterThan(-1);
		expect(end).toBeGreaterThan(start);
		const block = css.slice(start, end);
		expect(block).toContain("var(--muted)");
		expect(block).toContain("var(--accent)");
		expect(block).not.toMatch(/#[0-9a-f]{3,8}\b/i);
		expect(block).not.toMatch(/rgba?\(/i);
	});
});
