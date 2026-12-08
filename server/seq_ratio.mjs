// Triển khai lại difflib.SequenceMatcher(None, a, b, autojunk=False).ratio() của Python bằng JS,
// dùng cho "mức sửa" trong nhật ký (ban_soan_thao/nhat_ky.py: muc_sua). Thuật toán Ratcliff/Obershelp:
// tìm khối khớp dài nhất, rồi đệ quy sang hai nửa còn lại, cộng dồn số phần tử khớp (matches).
function longestMatch(a, b, alo, ahi, blo, bhi, b2j) {
  let besti = alo, bestj = blo, bestsize = 0;
  let j2len = new Map();
  for (let i = alo; i < ahi; i++) {
    const newj2len = new Map();
    const indices = b2j.get(a[i]) || [];
    for (const j of indices) {
      if (j < blo) continue;
      if (j >= bhi) break;
      const k = (j2len.get(j - 1) || 0) + 1;
      newj2len.set(j, k);
      if (k > bestsize) { besti = i - k + 1; bestj = j - k + 1; bestsize = k; }
    }
    j2len = newj2len;
  }
  return [besti, bestj, bestsize];
}

function buildB2j(b) {
  const b2j = new Map();
  for (let j = 0; j < b.length; j++) {
    const key = b[j];
    if (!b2j.has(key)) b2j.set(key, []);
    b2j.get(key).push(j);
  }
  return b2j;
}

function matchingBlocks(a, b) {
  const b2j = buildB2j(b);
  const queue = [[0, a.length, 0, b.length]];
  const blocks = [];
  while (queue.length) {
    const [alo, ahi, blo, bhi] = queue.pop();
    const [i, j, k] = longestMatch(a, b, alo, ahi, blo, bhi, b2j);
    if (k) {
      blocks.push([i, j, k]);
      if (alo < i && blo < j) queue.push([alo, i, blo, j]);
      if (i + k < ahi && j + k < bhi) queue.push([i + k, ahi, j + k, bhi]);
    }
  }
  return blocks;
}

/** Tỷ lệ giống nhau theo phần tử (0..1), tương đương difflib.SequenceMatcher(None, a, b, autojunk=False).ratio(). */
export function seqRatio(a, b) {
  if (!a.length && !b.length) return 1.0;
  const blocks = matchingBlocks(a, b);
  const matches = blocks.reduce((s, [, , k]) => s + k, 0);
  const total = a.length + b.length;
  return total ? (2.0 * matches) / total : 1.0;
}
