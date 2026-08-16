export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const { word, en, vi, categories } = req.body || {};
  if (!word || !Array.isArray(categories)) {
    return res.status(400).json({ error: 'Thiếu word hoặc categories' });
  }

  // tags: null + ok:false  -> có lỗi thật sự, để client dùng phương án dự phòng theo từ khoá
  // tags: [...] + ok:true  -> AI đã trả lời thành công (kể cả mảng rỗng là quyết định thật của AI)
  if (!process.env.ANTHROPIC_API_KEY) {
    console.error('[classify] Thiếu ANTHROPIC_API_KEY trong Environment Variables');
    return res.status(200).json({ tags: null, ok: false, error: 'ANTHROPIC_API_KEY chưa được cấu hình' });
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

    if (!r.ok) {
      const errText = await r.text().catch(() => '');
      console.error(`[classify] Anthropic API trả lỗi ${r.status}: ${errText.slice(0, 500)}`);
      return res.status(200).json({ tags: null, ok: false, error: `Anthropic API lỗi ${r.status}` });
    }

    const data = await r.json();
    const textBlocks = (data.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    const match = textBlocks.match(/\[[\s\S]*\]/);
    if (!match) {
      console.error('[classify] Không tìm thấy mảng JSON trong phản hồi:', textBlocks.slice(0, 300));
      return res.status(200).json({ tags: null, ok: false, error: 'Không phân tích được phản hồi của model' });
    }

    let parsed;
    try {
      parsed = JSON.parse(match[0]);
    } catch (e) {
      console.error('[classify] JSON.parse lỗi:', String(e));
      return res.status(200).json({ tags: null, ok: false, error: 'JSON không hợp lệ' });
    }
    if (!Array.isArray(parsed)) {
      return res.status(200).json({ tags: null, ok: false, error: 'Kết quả trả về không phải mảng' });
    }

    const tags = parsed.filter(t => categories.includes(t));
    return res.status(200).json({ tags, ok: true });
  } catch (e) {
    console.error('[classify] Lỗi không xác định:', String(e));
    return res.status(200).json({ tags: null, ok: false, error: String(e) });
  }
}
