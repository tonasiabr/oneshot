import { afterEach, expect, it, vi } from "vitest";
import { loadLinkPreview } from "../src/link-preview";

afterEach(() => {
	vi.restoreAllMocks();
});

it("builds a local preview without any outbound request", () => {
	const fetch = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Unexpected fetch"));
	const preview = loadLinkPreview("https://target.example.com/article?utm_source=test");

	expect(fetch).not.toHaveBeenCalled();
	expect(preview).toEqual({
		url: "https://target.example.com/article?utm_source=test",
		domain: "target.example.com",
		title: null,
		description: null,
		image: null,
		remote: false,
	});
});

it("does not resolve DNS, follow redirects or read remote metadata", () => {
	const fetch = vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("Unexpected fetch"));
	const preview = loadLinkPreview("http://127.0.0.1/latest/meta-data");

	expect(fetch).not.toHaveBeenCalled();
	expect(preview.domain).toBe("127.0.0.1");
	expect(preview.remote).toBe(false);
});

it("normalizes an absolute URL locally and rejects malformed input", () => {
	expect(loadLinkPreview("https://target.example.com").url).toBe("https://target.example.com/");
	expect(() => loadLinkPreview("not a URL")).toThrow();
});
