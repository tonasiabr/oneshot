import { readBoundedBody } from "./bounded-body";

/**
 * Informational update check against the single official repository.
 *
 * Scope: one fixed GitHub Releases API URL, one bounded JSON read, one
 * SemVer comparison. It never touches D1, never accepts a user-supplied URL,
 * follows no redirect, sends no token, and is called only by the authenticated
 * admin endpoint. The cache is per isolate (not global) and may be absent on a
 * cold start; both limits are documented in docs/update-notice.md.
 */

const RELEASES_URL = "https://api.github.com/repos/vitorgfaustino/boltlink/releases/latest";
const OFFICIAL_RELEASE_PREFIX = "/vitorgfaustino/boltlink/releases/tag/";
const REQUEST_TIMEOUT_MS = 3_000;
const MAX_RESPONSE_BYTES = 64 * 1024;
const SUCCESS_TTL_MS = 6 * 60 * 60 * 1000;
const FAILURE_TTL_MS = 5 * 60 * 1000;
const RATE_LIMIT_TTL_MS = 15 * 60 * 1000;
const MAX_BACKOFF_MS = 60 * 60 * 1000;

export type UpdateStatus = "up-to-date" | "update-available" | "ahead" | "unavailable";

export type UpdateCheckResult = {
	currentVersion: string;
	latestVersion: string | null;
	status: UpdateStatus;
	releaseUrl: string | null;
	checkedAt: string;
};

export type UpdateCheckDeps = {
	currentVersion: string;
	fetchImpl?: typeof fetch;
	now?: () => number;
};

type CacheEntry = { result: UpdateCheckResult; expiresAt: number };

let cache: CacheEntry | null = null;
let inFlight: Promise<UpdateCheckResult> | null = null;

/** Test-only: clear the per-isolate cache and the coalesced request. */
export function resetUpdateCheckForTests(): void {
	cache = null;
	inFlight = null;
}

export function parseSemver(value: string): { major: number; minor: number; patch: number } | null {
	const match = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.exec(value.trim());
	if (!match) return null;
	return { major: Number(match[1]), minor: Number(match[2]), patch: Number(match[3]) };
}

export function compareSemver(
	a: { major: number; minor: number; patch: number },
	b: { major: number; minor: number; patch: number },
): number {
	if (a.major !== b.major) return a.major > b.major ? 1 : -1;
	if (a.minor !== b.minor) return a.minor > b.minor ? 1 : -1;
	if (a.patch !== b.patch) return a.patch > b.patch ? 1 : -1;
	return 0;
}

function unavailableResult(currentVersion: string, now: number): UpdateCheckResult {
	return {
		currentVersion,
		latestVersion: null,
		status: "unavailable",
		releaseUrl: null,
		checkedAt: new Date(now).toISOString(),
	};
}

function isValidReleaseUrl(value: string, tag: string): boolean {
	let parsed: URL;
	try {
		parsed = new URL(value);
	} catch {
		return false;
	}
	if (parsed.protocol !== "https:" || parsed.hostname !== "github.com" || parsed.port) return false;
	if (parsed.username || parsed.password || parsed.search || parsed.hash) return false;
	if (!parsed.pathname.startsWith(OFFICIAL_RELEASE_PREFIX)) return false;
	return decodeURIComponent(parsed.pathname.slice(OFFICIAL_RELEASE_PREFIX.length)) === tag;
}

/**
 * Validate only the public fields the notice needs. A draft, prerelease,
 * malformed tag, wrong origin or mismatched URL is not a source of truth and
 * is treated exactly like an unavailable response.
 */
export function parseLatestRelease(
	payload: unknown,
	currentVersion: string,
	now: number,
): UpdateCheckResult | null {
	if (!payload || typeof payload !== "object") return null;
	const record = payload as Record<string, unknown>;
	if (record.draft === true || record.prerelease === true) return null;

	const tag = typeof record.tag_name === "string" ? record.tag_name : null;
	if (!tag || tag.length > 64) return null;
	const latest = parseSemver(tag);
	const current = parseSemver(currentVersion);
	if (!latest || !current) return null;

	const htmlUrl = typeof record.html_url === "string" ? record.html_url : null;
	if (!htmlUrl || htmlUrl.length > 512 || !isValidReleaseUrl(htmlUrl, tag)) return null;

	const comparison = compareSemver(latest, current);
	const status: UpdateStatus =
		comparison === 0 ? "up-to-date" : comparison > 0 ? "update-available" : "ahead";

	return {
		currentVersion,
		latestVersion: `${latest.major}.${latest.minor}.${latest.patch}`,
		status,
		releaseUrl: htmlUrl,
		checkedAt: new Date(now).toISOString(),
	};
}

function retryAfterMs(response: Response, now: number): number {
	const retryAfter = response.headers.get("retry-after");
	if (retryAfter) {
		const seconds = Number(retryAfter);
		if (Number.isFinite(seconds) && seconds > 0) {
			return Math.min(Math.max(seconds * 1_000, 60_000), MAX_BACKOFF_MS);
		}
	}
	const reset = response.headers.get("x-ratelimit-reset");
	if (reset) {
		const epochSeconds = Number(reset);
		if (Number.isFinite(epochSeconds) && epochSeconds > 0) {
			const delta = epochSeconds * 1_000 - now;
			if (delta > 0) return Math.min(Math.max(delta, 60_000), MAX_BACKOFF_MS);
		}
	}
	return RATE_LIMIT_TTL_MS;
}

/**
 * Check the latest stable GitHub release, using the per-isolate cache and a
 * short failure backoff. Repeated calls coalesce into one in-flight request.
 */
export async function checkForUpdates(deps: UpdateCheckDeps): Promise<UpdateCheckResult> {
	const now = deps.now ?? Date.now;
	const fetchImpl = deps.fetchImpl ?? fetch;
	const currentVersion = deps.currentVersion;

	if (!parseSemver(currentVersion)) {
		return unavailableResult(currentVersion, now());
	}

	const cached = cache;
	if (cached && now() < cached.expiresAt) return cached.result;
	if (inFlight) return inFlight;

	const run = (async (): Promise<UpdateCheckResult> => {
		const failure = (ttl = FAILURE_TTL_MS): UpdateCheckResult => {
			const result = unavailableResult(currentVersion, now());
			cache = { result, expiresAt: now() + ttl };
			return result;
		};

		try {
			const response = await fetchImpl(RELEASES_URL, {
				method: "GET",
				redirect: "manual",
				headers: {
					Accept: "application/vnd.github+json",
					"X-GitHub-Api-Version": "2022-11-28",
					"User-Agent": `BoltLink/${currentVersion}`,
				},
				signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
			});

			if (response.status === 403 || response.status === 429) {
				return failure(retryAfterMs(response, now()));
			}
			if (response.status !== 200) return failure();

			const contentType = response.headers.get("content-type") ?? "";
			if (!contentType.toLowerCase().includes("application/json")) return failure();

			const body = await readBoundedBody(
				response.body,
				response.headers.get("content-length"),
				MAX_RESPONSE_BYTES,
			);
			if (!("bytes" in body)) return failure();

			let payload: unknown;
			try {
				payload = JSON.parse(new TextDecoder("utf-8", { fatal: true, ignoreBOM: false }).decode(body.bytes));
			} catch {
				return failure();
			}

			const result = parseLatestRelease(payload, currentVersion, now());
			if (!result) return failure();

			cache = { result, expiresAt: now() + SUCCESS_TTL_MS };
			return result;
		} catch {
			return failure();
		} finally {
			inFlight = null;
		}
	})();

	inFlight = run;
	return run;
}
