import type { PdfTextItem } from '@avaliaif/shared'

/**
 * Extrai o texto posicionado de um PDF no próprio navegador (nada é enviado a servidores).
 * O pdf.js é carregado sob demanda, só quando alguém importa do SIGAA.
 */
const readPdfText = async (file: File): Promise<PdfTextItem[]> => {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  try {
    const document = await task.promise
    const items: PdfTextItem[] = []
    for (let number = 1; number <= document.numPages; number += 1) {
      const page = await document.getPage(number)
      const [x0, , x1] = page.view
      const content = await page.getTextContent()
      for (const item of content.items) {
        if (!('str' in item) || !item.str.trim()) continue
        items.push({ page: number, x: item.transform[4] as number, y: item.transform[5] as number, text: item.str, pageWidth: (x1 ?? 595) - (x0 ?? 0) })
      }
    }
    return items
  } finally {
    await task.destroy()
  }
}

export { readPdfText }
