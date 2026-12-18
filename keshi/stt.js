// ケシモジ：音声の文字起こし（この端末の中だけで動く。音声はどこにも送らない）
// はじめての時だけ、文字起こしの部品（モデル）をダウンロードして端末に保存する
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';

env.allowLocalModels = false;
env.useBrowserCache = true;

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
    const cs = cuts(audio), total = cs.length;
    let text = '';
    postMessage({ type: 'prog', done: 0, total, text });
    for (let i = 0; i < total; i++) {
      if (stop) { postMessage({ type: 'stopped', text }); return; }
      const part = audio.subarray(cs[i][0], cs[i][1]);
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
