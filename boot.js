// Serves the Japanese OCR model (stored as base64 text next to this file) to Tesseract,
// so everything stays on the artifact's own origin.
(function () {
  var realFetch = self.fetch.bind(self);
  self.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    if (/\/jpn\.traineddata\.gz$/.test(url)) {
      return realFetch(url + '.txt').then(function (r) {
        if (!r.ok) return r;
        return r.text().then(function (t) {
          var bin = atob(t.trim()), out = new Uint8Array(bin.length);
          for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
          return new Response(out, { status: 200 });
        });
      });
    }
    return realFetch(input, init);
  };
  importScripts('worker.min.js');
})();
