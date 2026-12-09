import test from 'node:test'
import assert from 'node:assert/strict'
import { Stack, Queue, LinkedList, buildReportTree, traverseTreeRecursive, buildDistrictGraph, breadthFirstSearch, buildWaitingQueue } from './structures.js'

const reports = [
  { id: 1, code: 'KC-1', title: 'Jalan berlubang', category: 'Jalan', district: 'Tegalsari', status: 'Menunggu', created_at: '2026-12-01T08:00:00Z' },
  { id: 2, code: 'KC-2', title: 'Lampu mati', category: 'PJU', district: 'Gubeng', status: 'Menunggu', created_at: '2026-12-02T08:00:00Z' },
  { id: 3, code: 'KC-3', title: 'Jalan retak', category: 'Jalan', district: 'Gubeng', status: 'Diproses', created_at: '2026-12-03T08:00:00Z' },
  { id: 4, code: 'KC-4', title: 'Saluran mampet', category: 'Drainase', district: 'Tegalsari', status: 'Selesai', created_at: '2026-12-04T08:00:00Z' }
]

test('Stack menerapkan LIFO dengan push, peek, dan pop', () => {
  const stack = new Stack(); stack.push('A'); stack.push('B')
  assert.equal(stack.peek(), 'B'); assert.equal(stack.pop(), 'B'); assert.equal(stack.pop(), 'A'); assert.equal(stack.pop(), null)
})

test('Queue menerapkan FIFO dengan enqueue dan dequeue', () => {
  const queue = new Queue(); queue.enqueue('A'); queue.enqueue('B')
  assert.equal(queue.peek(), 'A')
  assert.equal(queue.dequeue(), 'A'); assert.equal(queue.dequeue(), 'B'); assert.equal(queue.dequeue(), null)
  assert.equal(queue.size, 0)
})

test('Queue tetap FIFO setelah melewati ambang pemadatan internal', () => {
  const queue = new Queue()
  for (let i = 0; i < 150; i += 1) queue.enqueue(i)
  for (let i = 0; i < 100; i += 1) assert.equal(queue.dequeue(), i)
  for (let i = 150; i < 220; i += 1) queue.enqueue(i)
  assert.equal(queue.size, 120)
  assert.deepEqual(queue.toArray().slice(0, 4), [100, 101, 102, 103])
  for (let i = 100; i < 220; i += 1) assert.equal(queue.dequeue(), i)
  assert.equal(queue.dequeue(), null)
})

test('Linked List menambah, mencari ID/kode, menghapus, dan traversal node', () => {
  const list = new LinkedList(); reports.forEach(report => list.append(report))
  assert.equal(list.length, 4)
  assert.equal(list.findById(2).code, 'KC-2')
  assert.equal(list.findById('KC-3').id, 3)
  assert.equal(list.removeById('KC-1').code, 'KC-1')
  assert.equal(list.length, 3)
  assert.deepEqual(list.toArray().map(item => item.id), [2, 3, 4])
  assert.equal(list.removeById('KC-4').id, 4)
  list.append({ id: 5, code: 'KC-5' })
  assert.deepEqual(list.toArray().map(item => item.id), [2, 3, 5])
  assert.equal(list.tail.value.id, 5)
})

test('Tree menyusun kategori dan kecamatan lalu traversal rekursif', () => {
  const rows = traverseTreeRecursive(buildReportTree(reports))
  assert.equal(rows[0].type, 'root')
  assert.ok(rows.some(row => row.name === 'Jalan' && row.type === 'category'))
  assert.ok(rows.some(row => row.name === 'Tegalsari' && row.type === 'district'))
  assert.ok(rows.some(row => row.name.includes('KC-3')))
})

test('Graph membangun vertex-edge berdasarkan kategori dan BFS menelusuri komponen', () => {
  const graph = buildDistrictGraph(reports)
  assert.deepEqual(new Set(graph.vertices), new Set(['Tegalsari', 'Gubeng']))
  assert.deepEqual(breadthFirstSearch(graph, 'Tegalsari'), ['Tegalsari', 'Gubeng'])
  assert.deepEqual(breadthFirstSearch(graph, 'Tidak ada'), [])
})

test('Queue laporan menunggu diurutkan FIFO berdasarkan waktu masuk', () => {
  const queue = buildWaitingQueue([...reports].reverse())
  assert.deepEqual(queue.toArray().map(report => report.code), ['KC-1', 'KC-2'])
})
