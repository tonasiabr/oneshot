/** Bound bytes before decoding or handing a body to a parser. */
export async function readBoundedBody(
	body: ReadableStream<Uint8Array> | null,
	contentLength: string | null,
	maxBytes: number,
): Promise<{ bytes: Uint8Array } | { tooLarge: boolean }> {
	if (contentLength !== null && Number(contentLength) > maxBytes) {
		void body?.cancel().catch(() => {});
		return { tooLarge: true };
	}
	if (!body) return { bytes: new Uint8Array() };

	const reader = body.getReader();
	const chunks: Uint8Array[] = [];
	let total = 0;
	try {
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			total += value.byteLength;
			if (total > maxBytes) {
				void reader.cancel().catch(() => {});
				return { tooLarge: true };
			}
			if (value.byteLength) chunks.push(value);
		}
	} catch {
		return { tooLarge: false };
	} finally {
		reader.releaseLock();
	}

	const bytes = new Uint8Array(total);
	let offset = 0;
	for (const chunk of chunks) {
		bytes.set(chunk, offset);
		offset += chunk.byteLength;
	}
	return { bytes };
}
