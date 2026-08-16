import { kv } from '@vercel/kv';
import { computeWeight, weightedSample } from './_lib/weighted.js';

const KEY = 'vocab-flashcards-app:words'; // phải khớp với key trong api/words.js

// Escape các ký tự đặc biệt của Telegram legacy Markdown (_ * ` [)
function escapeMd(s) {
  return String(s ?? '').replace(/([_*`[])/g, '\\$1');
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
    const words = (await kv.get(KEY)) || [];
    if (words.length === 0) {
      return res.status(200).json({ sent: false, reason: 'Sổ từ vựng đang trống' });
    }

    const count = Math.min(10, words.length);
    const picks = weightedSample(words, count, computeWeight);

    const lines = picks
      .map((w, i) => {
        const ph = w.phonetic ? ` ${escapeMd(w.phonetic)}` : '';
        return `${i + 1}. *${escapeMd(w.word)}*${ph} — ${escapeMd(w.vi || '')}`;
      })
      .join('\n');

    const appUrl = process.env.APP_URL ? `\n\n🔗 Ôn ngay: ${process.env.APP_URL}` : '';
    const text = `📚 *Nhắc ôn từ vựng* (${picks.length} từ)\n\n${lines}${appUrl}`;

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
      words: picks.map(w => w.word),
      telegramError: tgData.ok ? undefined : tgData,
    });
  } catch (e) {
    return res.status(500).json({ error: String(e) });
  }
}
