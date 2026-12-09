// Fixes common OCR misreadings in Japanese care documents. Shared by スミヌリ and アセスメントプラス.
// Every fix replaces one character with one character, so positions never move (boxes stay on the right letters).
//   SumiFix.fixText('デイサ一ビスで機能訓錬')  → 'デイサービスで機能訓錬'（文字の入れかえだけ）
//   SumiFix.fixChars(['協','カ'])               → ['協','力']
// Works in a browser (window.SumiFix) or Node (module.exports).
(function (root) {
  const KATA = /[ァ-ヺー]/, KANJI = /[一-鿿々]/, HIRA = /[ぁ-ゖ]/;
  // look-alike pairs: [katakana, kanji/other]
  const PAIRS = [['カ', '力'], ['ロ', '口'], ['エ', '工'], ['ニ', '二'], ['ハ', '八'], ['タ', '夕'], ['ト', '卜'], ['ー', '一'], ['ヘ', 'へ'], ['ベ', 'べ'], ['ペ', 'ぺ'], ['リ', 'り'], ['オ', '才'], ['チ', '千']];
  const toKata = new Map(PAIRS.map(([k, o]) => [o, k])), toOther = new Map(PAIRS.map(([k, o]) => [k, o]));
  // care words: a misread look-alike or a near-miss of one of these is put back (same length only)
  const WORDS = ['要介護', '要支援', '認知症', '介護保険', '居宅介護支援', '訪問介護', '訪問看護', '訪問入浴', '通所介護', '通所リハビリ', 'デイサービス', 'デイケア', 'ショートステイ', 'ケアマネジャー', 'ケアプラン', 'モニタリング', 'アセスメント', 'サービス', 'リハビリテーション', 'ヘルパー', '福祉用具', '住宅改修', '手すり', '車いす', '歩行器', 'ポータブルトイレ', 'ベッド', 'センサーマット', '服薬', '既往歴', '主治医', '意見書', '認定調査', '区分変更', '担当者会議', '機能訓練', '入浴', '排泄', '食事', '更衣', '整容', '移乗', '移動', '見守り', '一部介助', '全介助', '自立', '転倒', '骨折', '高血圧', '糖尿病', '脳梗塞', '片麻痺', '骨粗しょう症', 'パーキンソン病', 'アルツハイマー', 'インスリン', '血圧', '体温', '褥瘡', '独居', '長男', '長女', '次男', '次女', '同居', '別居', 'キーパーソン', '緊急連絡先'];
  // characters the reader confuses with each other (each group: any member may be read as any other)
  const GROUPS = ['カ力', 'ロ口', 'エ工', 'ニ二', 'ハバパ八', 'ヒビピ', 'フブプ', 'ホボポ', 'タ夕', 'ト卜', 'ー一-－', 'ヘへベべペぺ', 'リり', 'オ才', 'チ千', '症証', '練錬', '援授', '護譲', '険検', '宅宅', '訪坊', '問間', '看着', '浴裕', '歴暦', '療瞭', '診珍', '剤済', '麻痺', 'ジシ', 'ズス', 'ドト', 'グク', 'ゲケ', 'ゴコ', 'ザサ', 'ダタ', 'デテ', 'ヅツ', 'ガカ'];
  const SAME = new Map(); for (const g of GROUPS) for (const c of g) SAME.set(c, (SAME.get(c) || '') + g);
  const cls = c => '[' + [...new Set(c + (SAME.get(c) || ''))].map(x => x.replace(/[\]\\^-]/g, '\\$&')).join('') + ']';
  const WORD_RX = WORDS.map(w => ({ w, rx: new RegExp([...w].map(cls).join(''), 'g') }));

  function fixChars(cs) {
    const out = cs.slice();
    const at = i => out[i] || '';
    for (let i = 0; i < out.length; i++) {
      const c = out[i], prev = at(i - 1), next = at(i + 1);
      // inside katakana: a kanji look-alike is the katakana (デイサ一ビス, ヘル八ー, カ口リー)
      if (toKata.has(c) && KATA.test(prev) && (KATA.test(next) || next === '' || !KANJI.test(next) && !HIRA.test(next))) out[i] = toKata.get(c);
      else if (toKata.has(c) && KATA.test(next) && KATA.test(at(i + 2)) && !KANJI.test(prev)) out[i] = toKata.get(c);
      // after a kanji and not followed by katakana: a katakana look-alike is the kanji (協カ, 人ロ, 人エ)
      else if (toOther.has(c) && c !== 'ー' && KANJI.test(prev) && !KATA.test(next) && !KATA.test(prev === '' ? '' : prev) ) out[i] = toOther.get(c);
    }
    // care words with a look-alike inside
    const s = out.join('');
    for (const { w, rx } of WORD_RX) {
      rx.lastIndex = 0; let m;
      while ((m = rx.exec(s))) if (m[0] !== w) { const a = [...s.slice(0, m.index)].length; [...w].forEach((ch, k) => { out[a + k] = ch; }); }
    }
    return out;
  }
  const fixText = t => String(t).split('\n').map(line => fixChars([...line]).join('')).join('\n');
  const api = { fixChars, fixText, WORDS, GROUPS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SumiFix = api;
})(typeof self !== 'undefined' ? self : this);
