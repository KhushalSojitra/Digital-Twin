export type ExportFormat = 'xlsx' | 'pdf' | 'json'

export const FORMAT_LABEL: Record<ExportFormat, string> = { xlsx: 'Excel (.xlsx)', json: 'JSON', pdf: 'PDF' }

export interface ExportTable {
  title: string
  headers: string[]
  rows: string[][]
}

/** Rough size so the Export dialog can show an estimate before downloading. */
export function estimateSize(table: ExportTable, format: ExportFormat): string {
  const chars = table.rows.reduce((n, r) => n + r.reduce((m, c) => m + c.length + 3, 0), 0) + table.headers.join().length
  const bytes = format === 'json' ? chars * 1.9 : format === 'pdf' ? chars * 1.25 + 9000 : chars * 0.55 + 6000
  return bytes > 1024 * 1024 ? `~${(bytes / 1024 / 1024).toFixed(1)} MB` : `~${(bytes / 1024).toFixed(1)} KB`
}

function save(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

const fileStem = (title: string) => `${title.replace(/[^\w-]+/g, '_').replace(/_+/g, '_').slice(0, 60) || 'tickets'}_${new Date().toISOString().slice(0, 10)}`

export async function downloadTable(table: ExportTable, format: ExportFormat) {
  const stem = fileStem(table.title)
  if (format === 'json') {
    const data = table.rows.map((r) => Object.fromEntries(table.headers.map((h, i) => [h, r[i] ?? ''])))
    save(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `${stem}.json`)
    return
  }
  if (format === 'xlsx') {
    const XLSX = await import('xlsx')
    const sheet = XLSX.utils.aoa_to_sheet([table.headers, ...table.rows])
    sheet['!cols'] = table.headers.map((h, i) => ({ wch: Math.min(60, Math.max(h.length, ...table.rows.slice(0, 200).map((r) => (r[i] ?? '').length)) + 2) }))
    const book = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(book, sheet, 'Tickets')
    const out = XLSX.write(book, { type: 'array', bookType: 'xlsx' })
    save(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${stem}.xlsx`)
    return
  }
  const { jsPDF } = await import('jspdf')
  const { default: autoTable } = await import('jspdf-autotable')
  const doc = new jsPDF({ orientation: table.headers.length > 5 ? 'landscape' : 'portrait', unit: 'pt' })
  doc.setFontSize(14)
  doc.text(table.title, 40, 40)
  doc.setFontSize(9)
  doc.text(`Generated ${new Date().toLocaleString()} · ${table.rows.length} tickets`, 40, 56)
  autoTable(doc, {
    head: [table.headers],
    body: table.rows,
    startY: 68,
    styles: { fontSize: 8, cellPadding: 4, overflow: 'linebreak' },
    headStyles: { fillColor: [40, 46, 56] },
    margin: { left: 40, right: 40 },
  })
  save(doc.output('blob'), `${stem}.pdf`)
}
