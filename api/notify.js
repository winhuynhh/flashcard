import { kv } from '@vercel/kv';
import { computeWeight, weightedShuffle } from './_lib/weighted.js';

const WORDS_KEY = 'vocab-flashcards-app:words'; // phải khớp với key trong api/words.js
const QUEUE_KEY = 'vocab-flashcards-app:notify-queue'; // trạng thái vòng quay không-lặp-lại

// Escape các ký tự đặc biệt của Telegram legacy Markdown (_ * ` [)
function escapeMd(s) {
  return String(s ?? '').replace(/([_*`[])/g, '\\$1');
}

// Lấy từ tiếp theo: ngẫu nhiên có trọng số, không lặp lại cho tới khi hết 1 vòng (mọi từ đều đã được gửi),
// rồi mới xáo trọng số lại và bắt đầu vòng mới. Tự "dọn dẹp" nếu từ bị xoá/thêm mới giữa các lần gọi.
async function pickNextWord(words) {
  const idSet = new Set(words.map(w => w.id));
  let state = (await kv.get(QUEUE_KEY)) || { pending: [], sent: [] };

  // loại bỏ id của từ đã bị xoá khỏi sổ
  state.pending = (state.pending || []).filter(id => idSet.has(id));
  state.sent = (state.sent || []).filter(id => idSet.has(id));

  // từ mới thêm vào sổ (chưa từng nằm trong pending/sent) -> đưa vào cuối hàng đợi hiện tại
  const known = new Set([...state.pending, ...state.sent]);
  const freshIds = words.map(w => w.id).filter(id => !known.has(id));
  state.pending.push(...freshIds);

  // hết 1 vòng (không còn từ nào để gửi) -> xáo trọng số lại, mở vòng mới
  if (state.pending.length === 0) {
    if (words.length === 0) {
      await kv.set(QUEUE_KEY, state);
      return { word: null, state };
    }
    state.pending = weightedShuffle(words, computeWeight).map(w => w.id);
    state.sent = [];
  }

  const nextId = state.pending.shift();
  state.sent.push(nextId);
  await kv.set(QUEUE_KEY, state);

  return { word: words.find(w => w.id === nextId) || null, state };
}

export default async function handler(req, res) {
  const secret = req.query.secret;
  if (!process.env.NOTIFY_SECRET || secret !== process.env.NOTIFY_SECRET) {
    return res.status(401).json({ error: 'Unauthorized — thiếu hoặc sai ?secret=' });
  }
  if (!process.env.TELEGRAM_BOT_TOKEN || !process.env.TELEGRAM_CHAT_ID) {
    return res.status(500).json({ error: 'Chưa cấu hình TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID' });
  }

  try {
    const words = (await kv.get(WORDS_KEY)) || [];
    if (words.length === 0) {
      return res.status(200).json({ sent: false, reason: 'Sổ từ vựng đang trống' });
    }

    const { word, state } = await pickNextWord(words);
    if (!word) {
      return res.status(200).json({ sent: false, reason: 'Không chọn được từ để gửi' });
    }

    const phLine = word.phonetic ? ` ${escapeMd(word.phonetic)}` : '';
    const enLine = word.en ? `\n_${escapeMd(word.en)}_` : '';
    const appUrl = process.env.APP_URL ? `\n\n🔗 Ôn ngay: ${process.env.APP_URL}` : '';
    const remaining = state.pending.length;
    const text = `📚 *Nhắc ôn từ vựng*\n\n*${escapeMd(word.word)}*${phLine} — ${escapeMd(word.vi || '')}${enLine}${appUrl}\n\n_(còn ${remaining} từ trong vòng này)_`;

    const tgRes = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: process.env.TELEGRAM_CHAT_ID,
        text,
        parse_mode: 'Markdown',
      }),
    });
    const tgData = await tgRes.json();

    return res.status(200).json({
      sent: !!tgData.ok,
      word: word.word,
      remainingInCycle: remaining,
      telegramError: tgData.ok ? undefined : tgData,
    });
  } catch (e) {
    return res.status(500).json({ error: String(e) });
  }
}
