/** Bound remote output before parsing; never include remote errors, prompts or headers in results. */
export async function responseJson(response: Response) {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('Invalid response');
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      size += chunk.value.byteLength;
      if (size > 65536) throw new Error('Invalid response');
      chunks.push(chunk.value);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8')) as unknown;
  } finally {
    await reader.cancel().catch(() => undefined);
    reader.releaseLock();
  }
}
