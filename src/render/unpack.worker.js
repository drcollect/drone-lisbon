// Fetches and unpacks one world file away from the main thread.
import { openFile } from '../worldfile.js';
onmessage = async ({ data: { id, url } }) => { try { const r = await fetch(url); if (!r.ok) throw new Error(r.status + ' ' + url); const d = await openFile(new Uint8Array(await r.arrayBuffer())); postMessage({ id, d }, [...new Set(Object.values(d.buf).map((a) => a.buffer))]); } catch (e) { postMessage({ id, err: String(e) }); } };
