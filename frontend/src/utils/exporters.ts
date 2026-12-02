/**
 * Relatórios gerados no navegador (sem servidor). Os dados vêm das mesmas consultas das telas,
 * portanto as exportações respeitam as mesmas permissões das regras do Firestore.
 */

type Cell = string | number | null | undefined

interface Table {
  name: string
  headers: string[]
  rows: Cell[][]
}

const safeName = (value: string) =>
  value.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9-_]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'relatorio'

const download = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const csvCell = (value: Cell): string => {
  if (value === null || value === undefined) return ''
  const text = typeof value === 'number' ? value.toLocaleString('pt-BR', { maximumFractionDigits: 4, useGrouping: false }) : value
  // Evita injeção de fórmulas ao abrir no Excel.
  const guarded = /^[=+\-@\t\r]/.test(text) && typeof value === 'string' ? `'${text}` : text
  return /[";\n\r]/.test(guarded) ? `"${guarded.replace(/"/g, '""')}"` : guarded
}

/** CSV com BOM e ponto e vírgula, compatível com o Excel em português. */
const exportCsv = (table: Table, fileBase: string) => {
  const lines = [table.headers, ...table.rows].map((row) => row.map(csvCell).join(';'))
  download(new Blob([`﻿${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' }), `${safeName(fileBase)}.csv`)
}

const exportXlsx = async (tables: Table[], fileBase: string) => {
  const { default: writeXlsxFile } = await import('write-excel-file/browser')
  const sheets = tables.map((table) => ({
    sheet: table.name.slice(0, 31),
    data: [
      table.headers.map((header) => ({ value: header, fontWeight: 'bold' as const })),
      ...table.rows.map((row) => row.map((cell) => (cell === undefined ? null : cell))),
    ],
  }))
  await writeXlsxFile(sheets as never).toFile(`${safeName(fileBase)}.xlsx`)
}

interface PdfSection {
  title: string
  paragraphs?: string[]
  table?: { headers: string[]; rows: Cell[][] }
  bars?: { label: string; value: number | null; max: number }[]
  list?: string[]
}

/** Monta o PDF em tons de cinza, legível em impressão monocromática. */
const buildPdf = async (title: string, subtitle: string, sections: PdfSection[]) => {
  const [{ jsPDF }, { autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')])
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' })
  const width = pdf.internal.pageSize.getWidth()
  const height = pdf.internal.pageSize.getHeight()
  const margin = 15
  let y = margin

  const ensure = (space: number) => {
    if (y + space > height - margin) {
      pdf.addPage()
      y = margin
    }
  }
  const text = (content: string, size: number, style: 'normal' | 'bold' = 'normal') => {
    pdf.setFont('helvetica', style)
    pdf.setFontSize(size)
    const lines = pdf.splitTextToSize(content, width - 2 * margin) as string[]
    for (const line of lines) {
      ensure(size * 0.5)
      pdf.text(line, margin, y)
      y += size * 0.45
    }
  }

  pdf.setTextColor(20)
  text(title, 16, 'bold')
  text(subtitle, 10)
  text(`Gerado em ${new Date().toLocaleString('pt-BR')}`, 8)
  y += 4

  for (const section of sections) {
    ensure(14)
    text(section.title, 12, 'bold')
    y += 1
    for (const paragraph of section.paragraphs ?? []) text(paragraph, 10)
    if (section.bars) {
      const labelWidth = 55
      const barWidth = width - 2 * margin - labelWidth - 18
      for (const bar of section.bars) {
        ensure(7)
        pdf.setFont('helvetica', 'normal')
        pdf.setFontSize(9)
        pdf.text(pdf.splitTextToSize(bar.label, labelWidth - 2)[0] as string, margin, y + 3.5)
        pdf.setDrawColor(120, 120, 120)
        pdf.setFillColor(235, 235, 235)
        pdf.rect(margin + labelWidth, y, barWidth, 5, 'FD')
        if (bar.value !== null) {
          pdf.setFillColor(70, 70, 70)
          pdf.rect(margin + labelWidth, y, (Math.max(0, bar.value) / bar.max) * barWidth, 5, 'F')
        }
        pdf.text(bar.value === null ? '—' : bar.value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), margin + labelWidth + barWidth + 2, y + 3.5)
        y += 7
      }
    }
    if (section.list) {
      for (const item of section.list) text(`• ${item}`, 9)
    }
    if (section.table) {
      autoTable(pdf, {
        startY: y,
        head: [section.table.headers],
        body: section.table.rows.map((row) => row.map((cell) => (typeof cell === 'number' ? cell.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) : cell ?? ''))),
        margin: { left: margin, right: margin },
        styles: { fontSize: 8, textColor: 20 },
        headStyles: { fillColor: 60, textColor: 255 },
        alternateRowStyles: { fillColor: 242 },
      })
      y = ((pdf as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y) + 4
    }
    y += 4
  }
  return pdf
}

const exportPdf = async (title: string, subtitle: string, sections: PdfSection[], fileBase: string) => {
  const pdf = await buildPdf(title, subtitle, sections)
  pdf.save(`${safeName(fileBase)}.pdf`)
}

export { exportCsv, exportXlsx, exportPdf, buildPdf, safeName, csvCell }
export type { Table, PdfSection, Cell }
