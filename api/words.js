import { kv } from '@vercel/kv';

const KEY = 'vocab-flashcards-app:words'; // đặt tên riêng để không đụng dữ liệu của project khác trong cùng database

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const words = (await kv.get(KEY)) || [];
      return res.status(200).json(words);
    }
    if (req.method === 'PUT') {
      const words = Array.isArray(req.body) ? req.body : [];
      await kv.set(KEY, words);
      return res.status(200).json({ ok: true, count: words.length });
    }
    res.setHeader('Allow', 'GET, PUT');
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (e) {
    return res.status(500).json({ error: String(e) });
  }
}
