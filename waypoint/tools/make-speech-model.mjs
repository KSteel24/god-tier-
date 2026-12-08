// Holt Whisper tiny (8 Bit, ONNX) nach public/models/whisper_tiny/. Einmalig, braucht Zugriff auf huggingface.co.
// Zur Laufzeit der App wird nichts nachgeladen; der Deploy teilt Dateien über 24 MiB in Teile.
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const ID = 'Xenova/whisper-tiny';
const HF = `https://huggingface.co/${ID}/resolve/main/`;
const dest = fileURLToPath(new URL(join('..', 'public', 'models', 'whisper_tiny'), import.meta.url));
mkdirSync(join(dest, 'onnx'), { recursive: true });
const FILES = [
  'config.json', 'generation_config.json', 'preprocessor_config.json', 'tokenizer.json', 'tokenizer_config.json',
  'onnx/encoder_model_quantized.onnx', 'onnx/decoder_model_merged_quantized.onnx',
];
for (const f of FILES) {
  const to = join(dest, f);
  if (existsSync(to)) continue;
  const res = await fetch(HF + f);
  if (!res.ok) throw new Error(`${f}: HTTP ${res.status}`);
  writeFileSync(to, Buffer.from(await res.arrayBuffer()));
  console.log('geladen', f);
}
console.log('Whisper tiny bereit:', dest);
