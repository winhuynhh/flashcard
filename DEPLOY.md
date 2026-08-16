# Hướng dẫn deploy Sổ Từ Vựng lên Vercel + nhắc ôn qua Telegram

Tổng thời gian: khoảng 20–30 phút cho lần đầu.

## Kiến trúc

- **Frontend**: `index.html` tĩnh (không cần build, không cần framework)
- **Backend**: 3 serverless function trong `/api`
  - `api/words.js` — đọc/ghi toàn bộ sổ từ vào Vercel KV
  - `api/classify.js` — gọi Claude (server-side, giấu API key) để gắn tag chủ đề
  - `api/notify.js` — endpoint mà cron ngoài sẽ gọi để bắn tin Telegram nhắc ôn
- **Database**: Vercel KV (Redis, qua Upstash)
- **Lịch gửi thông báo**: dùng cron **ngoài** (cron-job.org, miễn phí) thay vì Vercel Cron, vì Vercel Cron ở gói Hobby chỉ cho chạy tối đa 1 lần/ngày — không đủ cho nhu cầu 10 lần/ngày.

---

## Cách 3 — Deploy 100% qua trình duyệt (không cần Terminal, không cần cài Git/Node)

Đây là cách đơn giản nhất nếu bạn không quen dùng terminal — mọi thao tác đều bấm chuột trên web GitHub và Vercel.

### 1. Tạo tài khoản + repository trên GitHub
Vào github.com → tạo tài khoản miễn phí nếu chưa có. Bấm dấu **+** góc trên phải → **New repository**. Đặt tên (vd `so-tu-vung`), chọn **Private**, **không** tích "Add a README" → **Create repository**.

### 2. Upload code lên GitHub
Giải nén file zip ra máy (thao tác file bình thường, không cần cài gì). Vào trang repo vừa tạo → **Add file** → **Upload files**. Kéo thả toàn bộ nội dung bên trong thư mục `vocab-vercel-app` (kể cả thư mục `api`) vào ô upload — Chrome/Edge tự giữ đúng cấu trúc thư mục con.

> Nếu file trong `api/_lib/weighted.js` không lên đúng vị trí sau khi kéo thả: dùng **Add file → Create new file**, gõ thẳng đường dẫn đầy đủ vào ô tên file (vd `api/_lib/weighted.js`) — GitHub tự tạo thư mục con — rồi mở file gốc bằng Notepad/TextEdit, copy toàn bộ nội dung dán vào editor của GitHub. Lặp lại cho từng file nếu cần (8 file: `index.html`, `package.json`, `.env.example`, `.gitignore`, `DEPLOY.md`, `api/words.js`, `api/classify.js`, `api/notify.js`, `api/_lib/weighted.js`).

Cuối cùng bấm nút xanh **Commit changes**.

### 3. Import vào Vercel & Deploy
vercel.com/dashboard → **Add New...** → **Project** → **Import Git Repository** → (nếu chưa liên kết GitHub thì **Connect GitHub Account**, cho phép truy cập) → chọn repo `so-tu-vung` → **Import** → giữ nguyên mặc định (Vercel tự nhận là static + serverless, không cần chỉnh Build settings) → **Deploy**.

### 4. Kết nối database Redis cũ
Mở **project cũ** đang có database Redis/Upstash → tab **Storage** → bấm vào database → **Connect Project** → chọn `so-tu-vung` → **Connect**. Vercel tự thêm `KV_REST_API_URL`, `KV_REST_API_TOKEN` vào project mới.

### 5. Tạo Telegram Bot & lấy chat_id
Mở Telegram (app hoặc web.telegram.org) → nhắn **@BotFather** → `/newbot` → đặt tên + username (kết thúc bằng "bot") → nhận **token**. Mở bot vừa tạo, nhắn 1 tin bất kỳ. Mở tab trình duyệt mới, vào `https://api.telegram.org/bot<TOKEN>/getUpdates`, tìm số trong `"chat":{"id": ...}` — đó là `TELEGRAM_CHAT_ID`.

### 6. Lấy Anthropic API key
console.anthropic.com/settings/keys → **Create Key** → copy lại (chỉ hiện 1 lần).

### 7. Set Environment Variables & Redeploy
Project `so-tu-vung` → **Settings** → **Environment Variables** → thêm `ANTHROPIC_API_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `NOTIFY_SECRET` (tự đặt), `APP_URL` (URL production). Tab **Deployments** → dấu **...** ở bản mới nhất → **Redeploy**.

### 8. Test & lên lịch gửi 10 lần/ngày
Mở `https://<app>.vercel.app/api/notify?secret=<NOTIFY_SECRET>` trên trình duyệt, kiểm tra Telegram nhận tin. Vào cron-job.org → tạo tài khoản free → **Create cronjob** → URL ở trên → Schedule → **Custom** → `0 7,9,11,13,15,17,19,21,22,23 * * *` → Timezone `Asia/Ho_Chi_Minh` nếu có → **Save**.

---



Ưu điểm: mỗi lần sửa code và `git push`, Vercel **tự động deploy lại** — không cần gõ `vercel --prod` thủ công mỗi lần. Nếu chọn cách này thì **bỏ qua Bước 1 và 2 ở dưới**, làm theo đây, rồi tiếp tục từ Bước 3.

1. **Tạo tài khoản GitHub** (nếu chưa có) tại github.com. Cài Git nếu máy chưa có (git-scm.com cho Windows; macOS thường có sẵn, gõ `git --version` để kiểm tra).
2. **Tạo repository mới**: vào GitHub → dấu **+** góc trên phải → **New repository** → đặt tên (vd `so-tu-vung`) → chọn **Private** → **không** tích "Add a README" → **Create repository**.
3. **Đẩy code lên**: mở terminal, `cd` vào thư mục `vocab-vercel-app`, chạy:
   ```bash
   git init
   git add .
   git commit -m "init"
   git branch -M main
   ```
   Rồi copy đúng 2 dòng `git remote add origin ...` và `git push -u origin main` mà GitHub hiển thị sẵn ở trang repo vừa tạo (mục "…or push an existing repository from the command line"), dán vào chạy.
4. **Import vào Vercel**: vercel.com/dashboard → **Add New...** → **Project** → **Import Git Repository** → (nếu chưa liên kết GitHub thì **Connect GitHub Account** và cho phép truy cập) → chọn repo vừa tạo → **Import**.
5. Vercel tự nhận diện "Other" (không phải framework cụ thể) — giữ nguyên mặc định, bấm **Deploy**. Có thể thêm luôn Environment Variables ở màn hình này, hoặc để sau (xem Bước 6 phía dưới).
6. Từ giờ mỗi lần sửa code: `git add .` → `git commit -m "mô tả"` → `git push` — Vercel tự deploy lại, không cần làm gì thêm.

> Lưu ý: project đã có sẵn file `.gitignore` loại trừ `node_modules/`, `.vercel/`, `.env` — không lo lỡ đẩy nhầm thứ nhạy cảm lên GitHub.

---



```bash
npm install -g vercel
vercel login
```

## Bước 2 — Deploy lần đầu (chưa có env vars cũng deploy được, sẽ set sau)

Trong thư mục chứa các file này:

```bash
vercel
```

Trả lời các câu hỏi:
- Set up and deploy? **Y**
- Which scope? chọn account của bạn
- Link to existing project? **N** (trừ khi bạn đã tạo project này trước đó)
- Project name? đặt tên tuỳ ý, ví dụ `so-tu-vung`
- Directory? **.** (thư mục hiện tại)
- Override settings? **N**

Sau khi xong sẽ có 1 URL dạng `https://so-tu-vung-xxxx.vercel.app` — đây là bản deploy **preview**, chưa phải production. Chưa cần mở lên vội vì database và Telegram chưa cấu hình.

## Bước 3 — Kết nối database Redis vào project

Nếu bạn **đã có sẵn** một database Redis/Upstash/KV từ project khác, dùng lại luôn — không cần tạo mới, không tốn thêm chi phí:

1. Vào [vercel.com/dashboard](https://vercel.com/dashboard) → mở project **cũ** đang có database đó → tab **Storage**.
2. Bấm vào database → tìm nút **Connect Project** (hoặc **Projects** → **Connect**).
3. Chọn project mới `so-tu-vung` → Connect. Vercel sẽ tự thêm `KV_REST_API_URL`, `KV_REST_API_TOKEN`... vào project mới, trỏ về cùng 1 database.

> Code đã được chỉnh để lưu dữ liệu dưới key riêng `vocab-flashcards-app:words` — không đụng vào dữ liệu của project cũ đang dùng chung database này, nên hoàn toàn an toàn khi share.

**Nếu chưa có database nào / muốn tạo riêng:**

1. Vào project `so-tu-vung` → tab **Storage** → **Create Database**.
2. Vercel giờ cấp database qua Marketplace (không còn "Vercel KV" độc lập nữa) — chọn **Upstash** → **Redis**. Free tier của Upstash cho phép tới 10 database miễn phí (256MB, 500K lệnh/tháng mỗi cái), không cần thẻ.
3. Đặt tên, chọn region gần Việt Nam nhất (Singapore nếu có) → Create → **Connect to Project** → chọn `so-tu-vung`.

## Bước 4 — Tạo Telegram Bot

1. Mở Telegram, tìm **@BotFather**, nhắn `/newbot`.
2. Đặt tên bot (ví dụ `Vocab Reminder`) và username (phải kết thúc bằng `bot`, ví dụ `sotuvung_reminder_bot`).
3. BotFather trả về một **token** dạng `123456789:AAxxxxxxxxxxxxxxxxxxxxxxxxxxxxx` → lưu lại, đây là `TELEGRAM_BOT_TOKEN`.
4. Mở bot vừa tạo (link BotFather đưa), bấm **Start** hoặc nhắn bất kỳ tin gì (ví dụ "hi") để bot ghi nhận cuộc trò chuyện với bạn.
5. Lấy **chat_id** của bạn: mở trình duyệt, truy cập:
   ```
   https://api.telegram.org/bot<TOKEN>/getUpdates
   ```
   (thay `<TOKEN>` bằng token ở bước 3). Tìm trong JSON trả về mục `"chat":{"id": 123456789, ...}` — số đó chính là `TELEGRAM_CHAT_ID`.
   > Nếu JSON trả về rỗng `{"ok":true,"result":[]}`, nghĩa là bạn chưa nhắn tin cho bot — quay lại bước 4.

## Bước 5 — Lấy Anthropic API key

1. Vào [console.anthropic.com/settings/keys](https://console.anthropic.com/settings/keys).
2. Tạo key mới, đặt tên tuỳ ý, copy lại — đây là `ANTHROPIC_API_KEY`.
   > Key này dùng cho tính năng tự gắn tag chủ đề. Chi phí rất nhỏ vì model dùng là Haiku và chỉ chạy khi bạn thêm/sửa từ mới.

## Bước 6 — Set Environment Variables trên Vercel

Vào project → **Settings** → **Environment Variables**, thêm từng dòng (áp dụng cho cả Production + Preview):

| Key | Value |
|---|---|
| `ANTHROPIC_API_KEY` | key lấy ở Bước 5 |
| `TELEGRAM_BOT_TOKEN` | token lấy ở Bước 4 |
| `TELEGRAM_CHAT_ID` | chat id lấy ở Bước 4 |
| `NOTIFY_SECRET` | tự đặt 1 chuỗi bất kỳ, ví dụ `momo-vocab-8x2k` — đây là "mật khẩu" bảo vệ endpoint nhắc ôn |
| `APP_URL` | (tuỳ chọn) URL production của app, ví dụ `https://so-tu-vung.vercel.app` |

Sau khi thêm xong, vào tab **Deployments** → bấm vào bản deploy mới nhất → **Redeploy** (để các biến môi trường mới có hiệu lực).

## Bước 7 — Deploy production

```bash
vercel --prod
```

Mở URL production lên, thử thêm vài từ để chắc chắn:
- Từ điển tự tra được (phiên âm + định nghĩa EN)
- Tag chủ đề tự gắn được (đợi khoảng 1–2 giây sau khi thêm từ)
- Ôn tập theo lô/ngẫu nhiên/chủ đề hoạt động bình thường

## Bước 8 — Test endpoint nhắc ôn

Mở trình duyệt, truy cập:
```
https://<app-của-bạn>.vercel.app/api/notify?secret=<NOTIFY_SECRET bạn đặt ở Bước 6>
```
Nếu thấy Telegram nhận được tin nhắn kèm **1 từ** → thành công. Nếu lỗi, JSON trả về sẽ nói rõ nguyên nhân (thiếu token, sai chat id, sổ từ trống...).

## Bước 9 — Lên lịch gọi 10 lần/ngày bằng cron-job.org (miễn phí)

1. Vào [cron-job.org](https://cron-job.org), tạo tài khoản miễn phí.
2. **Create cronjob**:
   - **URL**: `https://<app-của-bạn>.vercel.app/api/notify?secret=<NOTIFY_SECRET>`
   - **Schedule** → chọn **Custom** → nhập biểu thức cron:
     ```
     0 7,9,11,13,15,17,19,21,22,23 * * *
     ```
     (nghĩa là chạy vào phút 0 của các giờ 7,9,11,13,15,17,19,21,22,23 — đúng 10 lần/ngày. Đổi giờ tuỳ ý theo thói quen của bạn, miễn giữ đúng 10 mốc.)
   - **Timezone**: chọn `Asia/Ho_Chi_Minh` nếu cron-job.org hỗ trợ (Settings → Time zone), để giờ chạy đúng giờ Việt Nam. Nếu không có, để UTC và tự trừ 7 giờ khi chọn mốc giờ ở trên.
3. Save. Từ giờ mỗi ngày bạn sẽ nhận đúng 10 tin nhắn Telegram, **mỗi tin 1 từ** — không lặp lại cho tới khi hết một "vòng" (đã gửi hết mọi từ trong sổ), thứ tự trong vòng được xáo trọng số ưu tiên theo mức độ engagement + tỉ lệ đúng/sai (từ ít ôn hoặc hay sai có xu hướng được gửi sớm hơn). Hết một vòng, hệ thống tự tính lại trọng số và mở vòng mới.

---

## Ghi chú

- Đây là app **một người dùng** (không có đăng nhập/phân quyền) — ai có URL và biết cách gọi `/api/words` đều đọc/ghi được sổ từ. Nếu cần bảo mật hơn, có thể thêm xác thực đơn giản (Basic Auth qua `vercel.json` hoặc kiểm tra header) — nói với tôi nếu bạn muốn bổ sung.
- `/api/notify` được bảo vệ bằng `?secret=`, không dùng Vercel Cron nội bộ nên không bị giới hạn tần suất của gói Hobby.
- Mỗi lần thêm từ sẽ tốn 1 lần gọi Claude Haiku để gắn tag — rất rẻ, nhưng nếu không muốn tốn phí này, có thể bỏ trống `ANTHROPIC_API_KEY`, app sẽ tự động dùng lại cách gắn tag theo từ khoá offline làm phương án dự phòng.
