import assert from 'node:assert/strict'
import test from 'node:test'
import { KOCAK_CATEGORIES, resolveKoCakFaq } from './faq.mjs'

test('normalizes spelling and answers common report-status questions locally', () => {
  const reply = resolveKoCakFaq('BAGAIMANA cek status laporan saya?')

  assert.match(reply, /Riwayat Laporan/)
  assert.match(reply, /Menunggu, Diproses, atau Selesai/)
})

test('answers photo privacy questions without claiming access to uploaded files', () => {
  const reply = resolveKoCakFaq('Foto saya aman?')

  assert.match(reply, /privat secara default/)
  assert.match(reply, /tidak dapat melihat file foto/)
})

test('returns the configured report categories', () => {
  const reply = resolveKoCakFaq('Apa saja kategori laporan?')

  for (const category of KOCAK_CATEGORIES) assert.ok(reply.includes(category))
})

test('leaves non-FAQ questions for the Gemini fallback', () => {
  assert.equal(resolveKoCakFaq('Mengapa genangan sering terjadi di kawasan saya?'), null)
})
