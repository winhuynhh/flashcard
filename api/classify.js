export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const { word, en, vi, categories } = req.body || {};
  if (!word || !Array.isArray(categories)) {
    return res.status(400).json({ error: 'Thiếu word hoặc categories' });
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    // Chưa cấu hình key -> fail soft, để frontend dùng phương án dự phòng theo từ khoá
    return res.status(200).json({ tags: [] });
  }

  const prompt = `Bạn đang gắn nhãn chủ đề cho một từ vựng tiếng Anh trong app flashcard học tiếng Việt.
Từ tiếng Anh: "${word}"
Định nghĩa tiếng Anh: "${en || '(không có)'}"
Nghĩa tiếng Việt: "${vi || '(không có)'}"

Danh sách chủ đề CỐ ĐỊNH — chỉ được chọn trong danh sách này, viết chính xác như liệt kê, không tự tạo chủ đề mới:
${categories.join(', ')}

Chọn TẤT CẢ chủ đề thực sự liên quan đến nghĩa của từ này (có thể chọn nhiều chủ đề cùng lúc nếu phù hợp, hoặc để mảng rỗng nếu từ quá chung chung / không thuộc chủ đề cụ thể nào trong danh sách). CHỈ trả lời bằng một mảng JSON các chuỗi, không kèm giải thích, không dùng markdown code block. Ví dụ hợp lệ: ["Thiên nhiên","Khoa học"] hoặc []`;

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 300,
        messages: [{ role: 'user', content: prompt }],
      }),
    });
    if (!r.ok) return res.status(200).json({ tags: [] });
    const data = await r.json();
    const textBlocks = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    const match = textBlocks.match(/\[[\s\S]*\]/);
    const tags = match ? JSON.parse(match[0]).filter(t => categories.includes(t)) : [];
    return res.status(200).json({ tags });
  } catch (e) {
    return res.status(200).json({ tags: [] });
  }
}
