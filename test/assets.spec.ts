// @vitest-environment node

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const publicPath = (file: string) => resolve(process.cwd(), "public", file);

function pngSize(file: string): [number, number] {
	const data = readFileSync(publicPath(file));
	expect([...data.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
	return [data.readUInt32BE(16), data.readUInt32BE(20)];
}

describe("visual identity assets", () => {
	it("keeps the final logo names and dimensions", () => {
		expect(pngSize("logo.png")).toEqual([720, 240]);
		expect(pngSize("logo-light.png")).toEqual([720, 240]);
	});

	it("generates the favicon set from the isolated symbol", () => {
		expect(pngSize("favicon-96x96.png")).toEqual([96, 96]);
		expect(pngSize("apple-touch-icon.png")).toEqual([180, 180]);
		expect(pngSize("web-app-manifest-192x192.png")).toEqual([192, 192]);
		expect(pngSize("web-app-manifest-512x512.png")).toEqual([512, 512]);
		const ico = readFileSync(publicPath("favicon.ico"));
		expect(ico.subarray(0, 4)).toEqual(Buffer.from([0, 0, 1, 0]));
		expect(ico.length).toBeGreaterThan(1_000);
	});

	it("bundles the self-hosted variable sans and its license", () => {
		for (const file of ["plus-jakarta-sans-latin.woff2", "plus-jakarta-sans-latin-ext.woff2"]) {
			const data = readFileSync(publicPath(`fonts/${file}`));
			expect(data.subarray(0, 4).toString("latin1")).toBe("wOF2");
			expect(data.length).toBeGreaterThan(10_000);
		}
		expect(readFileSync(publicPath("fonts/OFL.txt"), "utf8")).toContain("SIL Open Font License");
	});

	it("loads the sans without a third-party request", () => {
		const adminCss = readFileSync(publicPath("admin.css"), "utf8");
		const privacy = readFileSync(publicPath("privacidade.html"), "utf8");
		const home = readFileSync(resolve(process.cwd(), "src/index.ts"), "utf8");

		expect(adminCss).toContain('font-family: "Plus Jakarta Sans"');
		expect(adminCss).toContain("/fonts/plus-jakarta-sans-latin.woff2");
		expect(adminCss).toContain("--font: var(--font-sans)");
		expect(privacy).toContain("Plus Jakarta Sans");
		expect(home).toContain("Plus Jakarta Sans");
		expect(home).toContain("font-src 'self'");
		expect(`${adminCss}\n${privacy}\n${home}`).not.toMatch(/https:\/\/fonts\.(?:googleapis|gstatic)/);
	});

	it("wires dark/light logos, icons and manifest into the app surfaces", () => {
		const admin = readFileSync(publicPath("admin.html"), "utf8");
		const adminCss = readFileSync(publicPath("admin.css"), "utf8");
		const privacy = readFileSync(publicPath("privacidade.html"), "utf8");
		const home = readFileSync(resolve(process.cwd(), "src/index.ts"), "utf8");

		for (const source of [admin, privacy, home]) {
			expect(source).toContain('rel="icon"');
			expect(source).toContain("/favicon-96x96.png");
			expect(source).toContain("/apple-touch-icon.png");
			expect(source).toContain("/site.webmanifest");
		}
		expect(admin).toContain('class="logo-mark"');
		expect(admin).toContain('role="img"');
		expect(admin).toContain('aria-label="BoltLink"');
		expect(adminCss).toContain('background-image: url("/logo.png")');
		expect(adminCss).toContain('background-image: url("/logo-light.png")');
		expect(adminCss).toContain('html[data-theme="light"] .logo-mark');
	});

	it("keeps the manifest icons resolvable and free of source names", () => {
		const manifest = JSON.parse(readFileSync(publicPath("site.webmanifest"), "utf8"));
		expect(manifest.icons.map((icon: { src: string }) => icon.src)).toEqual([
			"/web-app-manifest-192x192.png",
			"/web-app-manifest-512x512.png",
		]);
		for (const icon of manifest.icons) {
			expect(() => pngSize(icon.src.replace(/^\//, ""))).not.toThrow();
		}

		const surfaces = [
			readFileSync(publicPath("admin.html"), "utf8"),
			readFileSync(publicPath("admin.css"), "utf8"),
			readFileSync(publicPath("privacidade.html"), "utf8"),
			readFileSync(resolve(process.cwd(), "src/index.ts"), "utf8"),
			JSON.stringify(manifest),
		].join("\n");
		expect(surfaces).not.toMatch(/logo-(?:light-)?new/i);
	});
});
