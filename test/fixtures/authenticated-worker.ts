import worker from "../../src/index";
import { accessFixture } from "./admin-auth";

const FIXTURE_KEY = "local-api-test-key";

// Existing behavior suites use loopback URLs for authenticated Admin/API
// fixtures. Attach real fixture credentials here, outside the Worker bundle.
// Tests of the boundary itself import the unwrapped Worker.
export default {
	async fetch(...[request, bindings, ctx]: Parameters<typeof worker.fetch>) {
		const url = new URL(request.url);
		const localFixture = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
		if (!localFixture || request.headers.has("Authorization")) return worker.fetch(request, bindings, ctx);

		if (url.pathname === "/api" || url.pathname.startsWith("/api/")) {
			const headers = new Headers(request.headers);
			headers.set("Authorization", `Bearer ${FIXTURE_KEY}`);
			return worker.fetch(new Request(request, { headers }), { ...bindings!, API_KEY: FIXTURE_KEY }, ctx);
		}

		if (url.pathname === "/admin" || url.pathname === "/admin.html") {
			const fixture = await accessFixture();
			const headers = new Headers(request.headers);
			headers.set("Cookie", `CF_Authorization=${fixture.token}`);
			const mock = fixture.mockJwks();
			try {
				return await worker.fetch(new Request(request, { headers }), { ...bindings!, ...fixture.bindings }, ctx);
			} finally {
				mock.mockRestore();
			}
		}

		return worker.fetch(request, bindings, ctx);
	},
};
