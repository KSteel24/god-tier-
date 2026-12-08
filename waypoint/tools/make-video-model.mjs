// Holt das Bildmodell (MobileCLIP S0, 8 Bit) und die Wasm-Laufzeit in public/ und rechnet die Etiketten-Vektoren vor.
// Aufruf: node tools/make-video-model.mjs   (einmalig, braucht Zugriff auf huggingface.co; zur Laufzeit der App wird nichts nachgeladen)
import { mkdirSync, copyFileSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const ID = 'Xenova/mobileclip_s0';
const HF = 'https://huggingface.co/' + ID + '/resolve/main/';
const pub = (...p) => fileURLToPath(new URL(join('..', 'public', ...p), import.meta.url));
const dest = pub('models', 'mobileclip_s0');
mkdirSync(join(dest, 'onnx'), { recursive: true });

async function get(file, to) {
  if (existsSync(to)) return;
  const res = await fetch(HF + file);
  if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
  writeFileSync(to, Buffer.from(await res.arrayBuffer()));
  console.log('geladen', file);
}
await get('config.json', join(dest, 'config.json'));
await get('preprocessor_config.json', join(dest, 'preprocessor_config.json'));
await get('onnx/vision_model_quantized.onnx', join(dest, 'onnx', 'vision_model_quantized.onnx'));

// Laufzeit (CPU, Wasm) aus onnxruntime-web, damit nichts von einem CDN kommt.
mkdirSync(pub('ort'), { recursive: true });
const ort = fileURLToPath(new URL('../node_modules/onnxruntime-web/dist/', import.meta.url));
for (const f of ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm']) copyFileSync(join(ort, f), pub('ort', f));

// Etiketten-Vektoren einmal vorrechnen (Textmodell nur hier, nicht in der App).
const { env, AutoTokenizer, CLIPTextModelWithProjection } = await import('@huggingface/transformers');
env.cacheDir = join(tmpdir(), 'waypoint-hf-cache');
const labelsSrc = readFileSync(fileURLToPath(new URL('../src/lib/videoLabels.ts', import.meta.url)), 'utf8');
const labels = [...labelsSrc.matchAll(/id: '([^']+)', de: '[^']+', prompt: '([^']+)'/g)].map((m) => ({ id: m[1], prompt: m[2] }));
const tok = await AutoTokenizer.from_pretrained(ID);
const model = await CLIPTextModelWithProjection.from_pretrained(ID, { dtype: 'q8' });
const inputs = tok(labels.map((l) => l.prompt), { padding: 'max_length', truncation: true });
const { text_embeds } = await model(inputs);
const dim = text_embeds.dims[1];
const out = labels.map((l, i) => ({ id: l.id, vec: Array.from(text_embeds.data.slice(i * dim, (i + 1) * dim), (x) => Math.round(x * 1e4) / 1e4) }));
writeFileSync(pub('models', 'labels.json'), JSON.stringify({ model: ID, dim, labels: out }));
console.log(`labels.json: ${out.length} Etiketten, Dimension ${dim}`);
