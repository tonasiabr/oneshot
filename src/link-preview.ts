/**
 * Local-only link preview.
 *
 * The published 3.2.1 preview fetched arbitrary remote URLs from the Worker.
 * That creates an SSRF primitive and a DNS-rebinding window that cannot be
 * closed with a DNS preflight: fetch() resolves the hostname again when it
 * connects. Cloudflare Free does not provide an egress-pinned HTTP fetch, and
 * a hand-written TCP/TLS client would add a large, unvalidated surface to an
 * otherwise small Worker. The safe free-compatible behavior is therefore a
 * local preview derived only from the URL the operator already entered.
 *
 * This module deliberately performs no DNS, network or storage access. The
 * Admin keeps the URL/domain/UTM review experience; remote title, description
 * and image metadata are not fetched. See docs/security-remediation-3.2.1.md
 * for the recorded functional reduction and the conditions for revisiting it.
 */

export type LinkPreview = {
	url: string;
	domain: string;
	title: null;
	description: null;
	image: null;
	remote: false;
};

export function loadLinkPreview(sourceUrl: string): LinkPreview {
	const source = new URL(sourceUrl);
	return {
		url: source.href,
		domain: source.hostname.replace(/\.$/, ""),
		title: null,
		description: null,
		image: null,
		remote: false,
	};
}
