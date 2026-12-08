# React + Vite

## Notifikasi WhatsApp

Notifikasi dikirim melalui Meta WhatsApp Cloud API oleh Supabase Edge Function
`notify-whatsapp`.

1. Jalankan seluruh isi `supabase-schema.sql` pada SQL Editor Supabase.
2. Pasang Supabase CLI, lalu deploy function:

```powershell
supabase functions deploy notify-whatsapp --project-ref <PROJECT_REF>
supabase secrets set `
  WHATSAPP_META_ACCESS_TOKEN=<TOKEN_META> `
  WHATSAPP_META_PHONE_NUMBER_ID=<PHONE_NUMBER_ID> `
  WHATSAPP_RECIPIENT_PHONE=<RECIPIENT_PHONE>
```

Gunakan nomor Meta yang sudah terverifikasi sebagai pengirim. Nomor penerima disimpan sebagai
format internasional; setelah set, nomor tetap tidak dikirim ke browser.

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
