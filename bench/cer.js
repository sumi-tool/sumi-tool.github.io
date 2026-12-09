// Character error rate (CER) for comparing OCR results with the correct text.
// Same yardstick for スミヌリ and アセスメントプラス: both texts are normalized (NFKC, look-alike long marks unified,
// all spaces and line breaks removed), then CER = edit distance / length of the correct text.
// Usage (browser or Node): const { cer } = SumiBench; cer(ocrText, correctText) → { cer, errors, length }
(function (root) {
  function normalize(s) {
    return String(s || '').normalize('NFKC')
      .replace(/[ｰ―‐－−—]/g, 'ー')
      .replace(/[\s　]+/g, '');
  }
  function distance(a, b) {
    const A = [...a], B = [...b], n = A.length, m = B.length;
    let prev = new Array(m + 1), cur = new Array(m + 1);
    for (let j = 0; j <= m; j++) prev[j] = j;
    for (let i = 1; i <= n; i++) {
      cur[0] = i;
      for (let j = 1; j <= m; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (A[i - 1] === B[j - 1] ? 0 : 1));
      [prev, cur] = [cur, prev];
    }
    return prev[m];
  }
  function cer(ocr, truth) {
    const t = normalize(truth), o = normalize(ocr), errors = distance(o, t);
    return { cer: t.length ? errors / t.length : 0, errors, length: [...t].length };
  }
  const api = { normalize, distance, cer };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SumiBench = api;
})(typeof self !== 'undefined' ? self : this);
