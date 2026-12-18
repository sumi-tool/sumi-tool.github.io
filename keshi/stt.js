// ケシモジ：音声の文字起こし（この端末の中だけで動く。音声はどこにも送らない）
// はじめての時だけ、文字起こしの部品（モデル）をダウンロードして端末に保存する
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';

env.allowLocalModels = false;
env.useBrowserCache = true;
// 使えるCPUの数だけ並べて動かす（ページが対応しているとき）
try { if (self.crossOriginIsolated) env.backends.onnx.wasm.numThreads = Math.min(8, Math.max(1, (navigator.hardwareConcurrency || 4) - 1)); } catch (e) {}

const MODELS = {
  fast: 'onnx-community/whisper-base',
  good: 'onnx-community/whisper-small',
};
const SR = 16000;
const MAXC = 28 * SR, MINC = 18 * SR, FR = SR / 10;
// 18〜28秒の間で、いちばん静かな所（言葉のすき間）で区切る
function cuts(a) {
  const out = []; let s = 0;
  while (s < a.length) {
    if (a.length - s <= MAXC) { out.push([s, a.length]); break; }
    let best = s + MAXC, bv = Infinity;
    for (let p = s + MINC; p + FR <= s + MAXC; p += FR / 2) {
      let e = 0; for (let j = p; j < p + FR; j += 4) e += a[j] * a[j];
      if (e < bv) { bv = e; best = p + FR / 2; }
    }
    out.push([s, best]); s = best;
  }
  return out;
}

// 長い無音（会話のとぎれ）をちぢめて、読む量を減らす（0.6秒より長い無音は0.4秒にする）
function trim(a) {
  const F = SR / 50; const n = Math.floor(a.length / F); const en = new Float32Array(n);
  for (let i = 0; i < n; i++) { let e = 0; for (let j = i * F; j < (i + 1) * F; j += 2) e += a[j] * a[j]; en[i] = e / (F / 2); }
  const sorted = Float32Array.from(en).sort(); const floor = sorted[Math.floor(n * 0.1)] || 0;
  const th = Math.max(1e-6, floor * 4);
  const out = new Float32Array(a.length); let o = 0, quiet = 0;
  for (let i = 0; i < n; i++) {
    if (en[i] < th) quiet++; else quiet = 0;
    if (quiet > 20) continue; // 0.4秒をこえた無音はすてる
    out.set(a.subarray(i * F, (i + 1) * F), o); o += F;
  }
  return out.subarray(0, o);
}
let asr = null, asrKey = '', stop = false;

async function pickDevice() {
  try {
    if (navigator.gpu && await navigator.gpu.requestAdapter()) return 'webgpu';
  } catch (e) {}
  return 'wasm';
}

async function load(quality) {
  const key = quality;
  if (asr && asrKey === key) return asr;
  const device = await pickDevice();
  const files = {};
  const opts = {
    device,
    dtype: device === 'webgpu'
      ? { encoder_model: 'fp32', decoder_model_merged: 'q4' }
      : { encoder_model: 'q8', decoder_model_merged: 'q8' },
    progress_callback: p => {
      if (p.status === 'progress' && p.file) {
        files[p.file] = [p.loaded || 0, p.total || 0];
        let a = 0, b = 0;
        for (const k in files) { a += files[k][0]; b += files[k][1]; }
        postMessage({ type: 'dl', loaded: a, total: b });
      }
    },
  };
  postMessage({ type: 'status', text: device === 'webgpu' ? '準備中（はやいモード）' : '準備中' });
  asr = await pipeline('automatic-speech-recognition', MODELS[quality] || MODELS.good, opts);
  asrKey = key;
  return asr;
}

self.onmessage = async e => {
  const d = e.data;
  if (d.type === 'stop') { stop = true; return; }
  if (d.type !== 'run') return;
  stop = false;
  try {
    const t = await load(d.quality);
    const audio = d.audio;
    const audio2 = trim(audio);
    const cs = cuts(audio2), total = cs.length;
    let text = '';
    postMessage({ type: 'prog', done: 0, total, text });
    for (let i = 0; i < total; i++) {
      if (stop) { postMessage({ type: 'stopped', text }); return; }
      const part = audio2.subarray(cs[i][0], cs[i][1]);
      // ほとんど無音の部分はとばす
      let e2 = 0; for (let j = 0; j < part.length; j += 16) e2 += part[j] * part[j];
      if (e2 / (part.length / 16) > 1e-6) {
        const r = await t(part, { language: 'japanese', task: 'transcribe' });
        const s = (r && r.text || '').trim();
        if (s) text += s; // 区切りを入れずにつなぐ（番号などが分かれないように）
      }
      postMessage({ type: 'prog', done: i + 1, total, text });
    }
    postMessage({ type: 'done', text });
  } catch (err) {
    postMessage({ type: 'error', message: String(err && err.message || err) });
  }
};
