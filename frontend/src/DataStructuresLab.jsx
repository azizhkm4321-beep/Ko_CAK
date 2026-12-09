import { useMemo, useState } from 'react'
import { buildDistrictGraph, buildReportTree, buildWaitingQueue, breadthFirstSearch, LinkedList, Stack, traverseTreeRecursive } from './lib/structures.js'

const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm'
const button = 'rounded-lg bg-teal-700 px-3 py-2 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-40'

function DataStructuresLab({ reports }) {
  const [stack] = useState(() => new Stack())
  const [stackVersion, setStackVersion] = useState(0)
  const [stackMessage, setStackMessage] = useState('Belum ada aktivitas demonstrasi.')
  const [queueRemovedIds, setQueueRemovedIds] = useState([])
  const [graphStart, setGraphStart] = useState('')
  const [graphVisited, setGraphVisited] = useState([])
  const [linkedSearch, setLinkedSearch] = useState('')
  const [linkedAction, setLinkedAction] = useState('')

  const waitingQueue = useMemo(() => buildWaitingQueue(reports.filter(report => !queueRemovedIds.includes(String(report.id)))), [reports, queueRemovedIds])
  const linkedList = useMemo(() => {
    const list = new LinkedList()
    reports.forEach(report => list.append(report))
    return list
  }, [reports])
  const treeRows = useMemo(() => traverseTreeRecursive(buildReportTree(reports)), [reports])
  const graph = useMemo(() => buildDistrictGraph(reports), [reports])
  const searchedReport = linkedSearch.trim() ? linkedList.findById(linkedSearch.trim()) : null
  const stackItems = stack.toArray()
  const queueItems = waitingQueue.toArray()

  const pushStack = () => {
    const action = { id: `${Date.now()}-${stack.size}`, label: `Melihat ringkasan ${reports.length} laporan`, time: new Date().toLocaleTimeString('id-ID') }
    stack.push(action)
    setStackVersion(version => version + 1)
    setStackMessage(`Push berhasil: ${action.label}`)
  }
  const popStack = () => {
    const action = stack.pop()
    setStackVersion(version => version + 1)
    setStackMessage(action ? `Pop berhasil: ${action.label}` : 'Stack kosong, tidak ada aktivitas yang dapat di-pop.')
  }
  const addLinkedNode = () => {
    const suffix = Date.now().toString().slice(-6)
    const demoNode = {
      id: `demo-${Date.now()}`,
      code: `DEMO-${suffix}`,
      title: 'Node demonstrasi',
      category: 'Uji struktur data',
      district: 'Data simulasi'
    }
    linkedList.append(demoNode)
    setLinkedAction(`Node ${demoNode.code} ditambahkan ke salinan demonstrasi. Database tidak diubah.`)
  }

  const removeLinkedHead = () => {
    if (!linkedList.head) { setLinkedAction('Linked List kosong.'); return }
    const removed = linkedList.removeById(linkedList.head.value.id)
    setLinkedAction(`Node ${removed.code || removed.id} dihapus dari salinan demonstrasi. Database tidak diubah.`)
  }
  const runGraph = () => setGraphVisited(breadthFirstSearch(graph, graphStart))

  return (
    <section className="mt-8 space-y-6" aria-labelledby="data-structure-title">
      <div className="rounded-3xl bg-slate-950 p-6 text-white sm:p-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-teal-300">Modul akademik · Struktur Data</p>
        <h2 id="data-structure-title" className="mt-2 text-2xl font-extrabold sm:text-3xl">Laboratorium Struktur Data KoCAK</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-300">Modul uji untuk memperlihatkan operasi Stack, Queue, Linked List, Rekursif, Tree, dan Graph menggunakan data laporan yang dimuat dari database.</p>
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-white/10 p-3"><p className="text-xs text-slate-300">Total laporan</p><strong className="text-2xl">{reports.length}</strong></div>
          <div className="rounded-xl bg-white/10 p-3"><p className="text-xs text-slate-300">Antrean menunggu</p><strong className="text-2xl">{waitingQueue.size}</strong></div>
          <div className="rounded-xl bg-white/10 p-3"><p className="text-xs text-slate-300">Node Linked List</p><strong className="text-2xl">{linkedList.length}</strong></div>
          <div className="rounded-xl bg-white/10 p-3"><p className="text-xs text-slate-300">Vertex Graph</p><strong className="text-2xl">{graph.vertices.length}</strong></div>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <article className={card}>
          <div className="flex items-center justify-between gap-3"><h3 className="text-lg font-extrabold">1. Stack — LIFO</h3><span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-bold text-violet-700">Push / Pop / Peek</span></div>
          <p className="mt-2 text-sm text-slate-600">Menyimpan riwayat aktivitas demonstrasi. Aktivitas terakhir yang masuk akan menjadi aktivitas pertama yang dikeluarkan.</p>
          <div className="mt-4 flex flex-wrap gap-2"><button className={button} onClick={pushStack}>Push aktivitas</button><button className={button} onClick={popStack} disabled={!stackItems.length}>Pop (Undo)</button><button className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold" onClick={() => setStackMessage(stack.peek() ? `Peek: ${stack.peek().label}` : 'Stack kosong.')}>Peek</button></div>
          <p className="mt-3 text-sm font-medium text-teal-800" role="status">{stackMessage}</p>
          <ol className="mt-3 space-y-2">{stackItems.length ? stackItems.map((item, index) => <li key={item.id} className="rounded-lg bg-slate-50 p-3 text-sm">{index === 0 ? 'TOP → ' : ''}{item.label} <span className="text-slate-400">({item.time})</span></li>) : <li className="text-sm text-slate-400">Stack masih kosong.</li>}</ol>
          <span className="sr-only">Versi stack {stackVersion}</span>
        </article>

        <article className={card}>
          <div className="flex items-center justify-between gap-3"><h3 className="text-lg font-extrabold">2. Queue — FIFO</h3><span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">Enqueue / Dequeue</span></div>
          <p className="mt-2 text-sm text-slate-600">Antrean laporan berstatus Menunggu, diurutkan dari waktu laporan paling awal. Dequeue di sini hanya simulasi dan tidak mengubah status database.</p>
          <div className="mt-4 rounded-xl bg-amber-50 p-4"><p className="text-xs font-bold uppercase text-amber-800">Front / laporan berikutnya</p><p className="mt-1 font-bold text-slate-800">{waitingQueue.peek()?.code ?? 'Antrean kosong'}</p><p className="text-sm text-slate-600">{waitingQueue.peek()?.title ?? 'Belum ada laporan menunggu.'}</p></div>
          <p className="mt-3 text-sm text-slate-600">Urutan antrean: {queueItems.slice(0, 8).map(item => item.code).join(' → ') || '—'}{queueItems.length > 8 ? ' → …' : ''}</p>
          <button className={`${button} mt-3`} onClick={() => { const next = waitingQueue.dequeue(); if (next) setQueueRemovedIds(ids => [...ids, String(next.id)]) }} disabled={!waitingQueue.size}>Dequeue laporan berikutnya (simulasi)</button>
          <button className="ml-2 mt-3 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold" onClick={() => setQueueRemovedIds([])}>Reset antrean</button>
          <p className="mt-2 text-xs text-slate-500">Enqueue membentuk antrean FIFO dari laporan Menunggu; dequeue mengeluarkan laporan paling awal tanpa mengubah status di database.</p>
        </article>

        <article className={card}>
          <div className="flex items-center justify-between gap-3"><h3 className="text-lg font-extrabold">3. Linked List</h3><span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-bold text-sky-700">Node / Next</span></div>
          <p className="mt-2 text-sm text-slate-600">Setiap laporan disimpan sebagai node yang menunjuk ke node berikutnya. Data ditelusuri melalui pointer <code>next</code>.</p>
          <div className="mt-4 flex flex-wrap items-center gap-2"><input aria-label="ID atau kode laporan untuk pencarian linked list" value={linkedSearch} onChange={event => setLinkedSearch(event.target.value)} placeholder="Masukkan ID/kode laporan" className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm"/><button className={button} onClick={() => setLinkedAction(searchedReport ? `Ditemukan: ${searchedReport.code || searchedReport.id} — ${searchedReport.title}` : 'Node dengan ID/kode tersebut tidak ditemukan.')}>Cari node</button><button className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold" onClick={addLinkedNode}>Tambah node (uji)</button><button className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold" onClick={removeLinkedHead} disabled={!linkedList.length}>Hapus head (uji)</button></div>
          <p className="mt-3 text-sm text-teal-800" role="status">{linkedAction || `Terdapat ${linkedList.length} node dalam Linked List.`}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">{linkedList.toArray().slice(0, 6).map((item, index) => <div key={item.id} className="flex items-center gap-2"><span className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-xs font-bold">{item.code || item.id}</span>{index < Math.min(linkedList.length, 6) - 1 && <span className="text-sky-600">→</span>}</div>)}{linkedList.length > 6 && <span className="text-xs text-slate-500">… +{linkedList.length - 6} node</span>}<span className="text-xs font-bold text-slate-500">→ NULL</span></div>
          <p className="mt-2 text-xs text-slate-500">Penghapusan pada tombol uji hanya mengubah salinan struktur di memori, bukan menghapus laporan asli.</p>
        </article>

        <article className={card}>
          <div className="flex items-center justify-between gap-3"><h3 className="text-lg font-extrabold">4. Rekursif</h3><span className="rounded-full bg-fuchsia-50 px-3 py-1 text-xs font-bold text-fuchsia-700">Function call</span></div>
          <p className="mt-2 text-sm text-slate-600">Fungsi <code>traverseTreeRecursive()</code> memanggil dirinya sendiri untuk menelusuri setiap anak node hingga mencapai node terakhir.</p>
          <div className="mt-4 rounded-xl bg-fuchsia-50 p-4"><p className="text-2xl font-extrabold text-fuchsia-800">{treeRows.length}</p><p className="text-sm text-fuchsia-900">Node yang berhasil dikunjungi melalui rekursi</p></div>
          <p className="mt-3 text-xs text-slate-500">Basis rekursi: node tidak memiliki children. Setiap pemanggilan memproses satu node, lalu melanjutkan ke children.</p>
        </article>

        <article className={card}>
          <div className="flex items-center justify-between gap-3"><h3 className="text-lg font-extrabold">5. Tree</h3><span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">Hierarki</span></div>
          <p className="mt-2 text-sm text-slate-600">Data laporan disusun bertingkat: root → kategori → kecamatan → laporan.</p>
          <div className="mt-4 max-h-72 space-y-1 overflow-auto rounded-xl bg-slate-50 p-3">{treeRows.slice(0, 100).map((node, index) => <div key={`${node.type}-${node.name}-${index}`} style={{ paddingLeft: `${node.depth * 16}px` }} className="text-sm"><span className="mr-2 text-slate-400">{node.depth ? '└' : '●'}</span><span className={node.type === 'root' ? 'font-extrabold' : node.type === 'category' ? 'font-bold text-teal-800' : node.type === 'district' ? 'font-semibold text-slate-700' : 'text-slate-500'}>{node.name}</span>{node.count !== null && <span className="ml-2 text-xs text-slate-400">({node.count})</span>}</div>)}{treeRows.length > 100 && <p className="text-xs text-slate-500">Menampilkan 100 dari {treeRows.length} node.</p>}</div>
        </article>

        <article className={card}>
          <div className="flex items-center justify-between gap-3"><h3 className="text-lg font-extrabold">6. Graph</h3><span className="rounded-full bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700">Vertex / Edge / BFS</span></div>
          <p className="mt-2 text-sm text-slate-600">Vertex adalah kecamatan yang memiliki laporan. Edge menghubungkan dua kecamatan yang mempunyai kategori laporan sama. Penelusuran memakai Breadth-First Search (BFS).</p>
          <label className="mt-4 block text-sm font-semibold" htmlFor="graph-start">Pilih vertex awal</label>
          <select id="graph-start" className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" value={graphStart} onChange={event => { setGraphStart(event.target.value); setGraphVisited([]) }}><option value="">Pilih kecamatan</option>{graph.vertices.map(vertex => <option key={vertex} value={vertex}>{vertex}</option>)}</select>
          <button className={`${button} mt-3`} disabled={!graphStart} onClick={runGraph}>Jalankan traversal BFS</button>
          <p className="mt-3 text-sm font-semibold text-teal-800">Urutan kunjungan: {graphVisited.join(' → ') || 'Belum dijalankan'}</p>
          <p className="mt-2 text-xs text-slate-500">Jumlah vertex: {graph.vertices.length}. Edge dibentuk berdasarkan kesamaan kategori laporan, bukan kedekatan geografis atau jalur jalan.</p>
        </article>
      </div>
      <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5 text-sm leading-6 text-slate-600"><strong className="text-slate-800">Catatan pengujian:</strong> Queue dan struktur laporan membaca data aktual dari database yang telah dimuat dashboard. Tombol Stack, pencarian/penghapusan Linked List, serta traversal Graph dapat dicoba saat presentasi. Operasi demonstrasi tidak menghapus atau mengubah laporan asli. Kompleksitas umum: Stack push/pop O(1) secara amortisasi; Queue enqueue/dequeue O(1) secara amortisasi dengan indeks head; Linked List append O(1), pencarian/penghapusan O(n), dan traversal O(n); Tree traversal O(n); BFS O(V + E).</div>
    </section>
  )
}

export default DataStructuresLab
