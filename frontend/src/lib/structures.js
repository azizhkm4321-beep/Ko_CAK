/** Implementasi struktur data yang dipakai KoCAK pada modul demonstrasi admin. */

// STACK (LIFO): riwayat tindakan lokal pada panel demonstrasi; pop mengembalikan tindakan terakhir.
export class Stack {
  #items = []
  push(item) { this.#items.push(item); return this.size }
  pop() { return this.#items.pop() ?? null }
  peek() { return this.#items.at(-1) ?? null }
  get size() { return this.#items.length }
  toArray() { return [...this.#items].reverse() }
}

// QUEUE (FIFO): antrean laporan berstatus Menunggu, dari yang paling lama masuk.
export class Queue {
  #items = []
  enqueue(item) { this.#items.push(item); return this.size }
  dequeue() { return this.#items.shift() ?? null }
  peek() { return this.#items[0] ?? null }
  get size() { return this.#items.length }
  toArray() { return [...this.#items] }
}

// LINKED LIST: node terhubung melalui pointer next; mendukung tambah, hapus, cari, traversal.
export class LinkedList {
  head = null
  length = 0
  append(value) {
    const node = { value, next: null }
    if (!this.head) this.head = node
    else {
      let current = this.head
      while (current.next) current = current.next
      current.next = node
    }
    this.length += 1
    return node
  }
  removeById(id) {
    if (!this.head) return null
    if (String(this.head.value.id) === String(id)) {
      const removed = this.head.value
      this.head = this.head.next
      this.length -= 1
      return removed
    }
    let current = this.head
    while (current.next && String(current.next.value.id) !== String(id)) current = current.next
    if (!current.next) return null
    const removed = current.next.value
    current.next = current.next.next
    this.length -= 1
    return removed
  }
  findById(id) {
    let current = this.head
    while (current) {
      if (String(current.value.id) === String(id)) return current.value
      current = current.next
    }
    return null
  }
  toArray() {
    const result = []
    let current = this.head
    while (current) { result.push(current.value); current = current.next }
    return result
  }
}

// TREE: kategori -> kecamatan -> laporan. Traversal dilakukan secara rekursif.
export function buildReportTree(reports) {
  const root = { name: 'Semua Laporan', type: 'root', children: [] }
  const categories = new Map()
  for (const report of reports) {
    const categoryName = report.category || 'Tanpa kategori'
    const districtName = report.district || 'Kecamatan belum diisi'
    if (!categories.has(categoryName)) {
      const categoryNode = { name: categoryName, type: 'category', children: [], count: 0 }
      categories.set(categoryName, categoryNode)
      root.children.push(categoryNode)
    }
    const categoryNode = categories.get(categoryName)
    let districtNode = categoryNode.children.find(node => node.name === districtName)
    if (!districtNode) {
      districtNode = { name: districtName, type: 'district', children: [], count: 0 }
      categoryNode.children.push(districtNode)
    }
    districtNode.children.push({ name: `${report.code || report.id} — ${report.title}`, type: 'report', children: [], reportId: report.id })
    districtNode.count += 1
    categoryNode.count += 1
  }
  return root
}

export function traverseTreeRecursive(node, depth = 0, output = []) {
  output.push({ name: node.name, type: node.type, depth, count: node.count ?? null, reportId: node.reportId ?? null })
  for (const child of node.children ?? []) traverseTreeRecursive(child, depth + 1, output)
  return output
}

// GRAPH: kecamatan adalah vertex; dua kecamatan terhubung bila keduanya memiliki laporan
// pada kategori yang sama. Ini adalah graph keterkaitan data laporan, bukan rute jalan fisik.
export function buildDistrictGraph(reports) {
  const vertices = new Set(reports.map(report => report.district).filter(Boolean))
  const categoriesByDistrict = new Map()
  for (const report of reports) {
    if (!report.district || !report.category) continue
    if (!categoriesByDistrict.has(report.district)) categoriesByDistrict.set(report.district, new Set())
    categoriesByDistrict.get(report.district).add(report.category)
  }
  const adjacency = new Map([...vertices].map(vertex => [vertex, new Set()]))
  const names = [...vertices]
  for (let i = 0; i < names.length; i += 1) {
    for (let j = i + 1; j < names.length; j += 1) {
      const a = categoriesByDistrict.get(names[i]) ?? new Set()
      const b = categoriesByDistrict.get(names[j]) ?? new Set()
      if ([...a].some(category => b.has(category))) {
        adjacency.get(names[i]).add(names[j])
        adjacency.get(names[j]).add(names[i])
      }
    }
  }
  return { vertices: names, adjacency }
}

// BFS graph traversal untuk menemukan kecamatan yang terhubung dari titik awal.
export function breadthFirstSearch(graph, start) {
  if (!graph.adjacency.has(start)) return []
  const visited = new Set([start])
  const queue = new Queue()
  const order = []
  queue.enqueue(start)
  while (queue.size) {
    const current = queue.dequeue()
    order.push(current)
    for (const neighbor of graph.adjacency.get(current) ?? []) {
      if (!visited.has(neighbor)) { visited.add(neighbor); queue.enqueue(neighbor) }
    }
  }
  return order
}

export function buildWaitingQueue(reports) {
  const queue = new Queue()
  const waiting = reports
    .filter(report => report.status === 'Menunggu')
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at))
  waiting.forEach(report => queue.enqueue(report))
  return queue
}
