# LaporCak frontend

Frontend React + Vite untuk platform pelaporan infrastruktur Kota Surabaya.
Panduan setup Supabase, OAuth Google, dan skenario uji ada di [`../README.md`](../README.md) dan [`../PANDUAN-UJI.md`](../PANDUAN-UJI.md).

## Menjalankan lokal

```bash
npm ci
npm run dev
```

Salin `.env.example` menjadi `.env` dan isi URL serta anon key Supabase. File `.env` berisi konfigurasi lokal dan jangan di-commit. Jangan pernah memakai service-role key di frontend.

## Notifikasi WhatsApp

Notifikasi dikirim melalui Meta WhatsApp Cloud API oleh Supabase Edge Function `notify-whatsapp`.
Jalankan `supabase-schema.sql`, deploy function, lalu atur secrets pada project Supabase:

```powershell
supabase functions deploy notify-whatsapp --project-ref <PROJECT_REF>
supabase secrets set `
  WHATSAPP_META_ACCESS_TOKEN=<TOKEN_META> `
  WHATSAPP_META_PHONE_NUMBER_ID=<PHONE_NUMBER_ID> `
  WHATSAPP_RECIPIENT_PHONE=<RECIPIENT_PHONE>
```

Gunakan nomor Meta yang telah diverifikasi sebagai pengirim. Secrets disimpan di Supabase, bukan di frontend.

## Chatbot AI Gemini

Chatbot hanya tersedia untuk pengguna yang login. Gemini API key disimpan sebagai environment secret server-side, bukan pada frontend. Ikuti bagian **Asisten AI Gemini** di [`../README.md`](../README.md) untuk menyiapkan file `.env` lokal, menjalankan `supabase-chatbot-rate-limit.sql`, dan deploy function dengan verifikasi JWT aktif.

## Pemeriksaan

```bash
npm run lint
npm run build
```
