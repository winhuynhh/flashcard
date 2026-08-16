// Trọng số ưu tiên: từ ít được ôn hoặc hay sai sẽ có điểm cao hơn.
export function computeWeight(w) {
  const c = (w.stats && w.stats.correct) || 0;
  const ic = (w.stats && w.stats.incorrect) || 0;
  const total = c + ic;
  if (total === 0) return 5; // chưa ôn lần nào -> ưu tiên cao nhất
  const accuracy = c / total;
  const engagement = Math.min(total, 10) / 10;
  const wrongBoost = (1 - accuracy) * 3;
  const lowEngageBoost = (1 - engagement) * 2;
  return 0.5 + wrongBoost + lowEngageBoost;
}

// Lấy mẫu ngẫu nhiên có trọng số, không lặp lại phần tử.
export function weightedSample(items, k, weightFn) {
  const pool = items.slice();
  const weights = pool.map(weightFn);
  const result = [];
  const n = Math.min(k, pool.length);
  for (let i = 0; i < n; i++) {
    const totalW = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * totalW;
    let idx = 0;
    for (; idx < pool.length; idx++) {
      r -= weights[idx];
      if (r <= 0) break;
    }
    if (idx >= pool.length) idx = pool.length - 1;
    result.push(pool[idx]);
    pool.splice(idx, 1);
    weights.splice(idx, 1);
  }
  return result;
}

// Xáo trộn có trọng số: phần tử trọng số cao hơn có xu hướng đứng trước, nhưng vẫn ngẫu nhiên.
export function weightedShuffle(items, weightFn) {
  return items
    .map(item => ({ item, key: Math.pow(Math.random(), 1 / Math.max(weightFn(item), 0.0001)) }))
    .sort((a, b) => b.key - a.key)
    .map(x => x.item);
}
