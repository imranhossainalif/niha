/** Read an OpenAI-style SSE stream and call onText with each content piece.
 *  Reasoning ("thinking") deltas come through onReasoning — they are NOT part of the answer, only progress. */
export async function readStream(body: ReadableStream<Uint8Array>, onText: (t: string) => void, onReasoning?: (t: string) => void) {
  const reader = body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith('data:')) continue; // also skips ': ping' heartbeats
      const data = line.slice(5).trim();
      if (data === '[DONE]') return;
      let j: { choices?: { delta?: { content?: string; reasoning?: string } }[]; error?: { message?: string } };
      try { j = JSON.parse(data); } catch { continue; }
      if (j.error) throw new Error(j.error.message || 'Error');
      const d = j.choices?.[0]?.delta;
      if (d?.content) onText(d.content);
      if (d?.reasoning && onReasoning) onReasoning(d.reasoning);
    }
  }
}
