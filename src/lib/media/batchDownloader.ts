import JSZip from 'jszip'

export interface DownloadBatchItem {
  id: string | number
  url: string
  title?: string | null
  description?: string | null
  createdAt?: string | null
  fileType?: string | null
}

export interface BatchProgress {
  completed: number
  total: number
  percent: number
  currentFileName?: string
  phase: 'fetching' | 'compressing' | 'saving'
}

export interface BatchDownloadOptions {
  items: DownloadBatchItem[]
  zipFilename?: string
  concurrency?: number
  onProgress?: (progress: BatchProgress) => void
  signal?: AbortSignal
}

/**
 * Sanitizes and disambiguates filenames inside the ZIP archive to prevent collisions.
 */
function sanitizeFileName(
  rawName: string,
  index: number,
  mimeType: string,
  existingNames: Set<string>
): string {
  // Infer extension from mimeType
  let ext = 'jpg'
  if (mimeType.includes('png')) ext = 'png'
  else if (mimeType.includes('webp')) ext = 'webp'
  else if (mimeType.includes('gif')) ext = 'gif'
  else if (mimeType.includes('mp4') || mimeType.includes('video')) ext = 'mp4'
  else if (mimeType.includes('pdf')) ext = 'pdf'

  let clean = rawName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_\-\s]/gi, '')
    .replace(/\s+/g, '_')
    .slice(0, 40)

  if (!clean) clean = `archivo_${index + 1}`

  // If clean name already ends with extension, strip it
  if (clean.endsWith(`.${ext}`)) {
    clean = clean.slice(0, -(ext.length + 1))
  }

  let candidate = `${clean}.${ext}`
  let counter = 1

  while (existingNames.has(candidate)) {
    candidate = `${clean}_(${counter}).${ext}`
    counter++
  }

  existingNames.add(candidate)
  return candidate
}

/**
 * Executes async tasks with limited concurrency to avoid network congestion and memory spikes.
 */
async function runWithConcurrency<T>(
  tasks: (() => Promise<T>)[],
  concurrency: number,
  signal?: AbortSignal
): Promise<T[]> {
  const results: T[] = new Array(tasks.length)
  let currentIndex = 0

  const worker = async () => {
    while (currentIndex < tasks.length) {
      if (signal?.aborted) {
        throw new DOMException('Download aborted by user', 'AbortError')
      }
      const index = currentIndex++
      results[index] = await tasks[index]()
    }
  }

  const workers = Array.from(
    { length: Math.min(concurrency, tasks.length) },
    () => worker()
  )

  await Promise.all(workers)
  return results
}

/**
 * Downloads multiple media items in batch and packages them into a clean .zip file.
 */
export async function downloadBatchAsZip({
  items,
  zipFilename = 'vetplatform_fotos_lote',
  concurrency = 3,
  onProgress,
  signal,
}: BatchDownloadOptions): Promise<Blob> {
  const validItems = items.filter(i => Boolean(i.url))
  const total = validItems.length

  if (total === 0) {
    throw new Error('No hay fotos o archivos válidos para descargar.')
  }

  const zip = new JSZip()
  const existingNames = new Set<string>()
  let completedCount = 0

  // Create tasks with bounded concurrency
  const tasks = validItems.map((item, idx) => async () => {
    if (signal?.aborted) {
      throw new DOMException('Download aborted by user', 'AbortError')
    }

    const res = await fetch(item.url, { signal })
    if (!res.ok) {
      throw new Error(`Error al descargar ${item.title || item.url}: ${res.statusText}`)
    }

    const blob = await res.blob()
    const mimeType = blob.type || 'image/jpeg'
    const fileName = sanitizeFileName(
      item.title || item.description || `foto_${item.id}`,
      idx,
      mimeType,
      existingNames
    )

    // Store directly inside ZIP (using STORE compression for already compressed media, saving CPU)
    zip.file(fileName, blob, {
      binary: true,
      comment: item.description || undefined,
      date: item.createdAt ? new Date(item.createdAt) : new Date(),
    })

    completedCount++
    if (onProgress) {
      onProgress({
        completed: completedCount,
        total,
        percent: Math.round((completedCount / total) * 80), // 0-80% for network fetching
        currentFileName: fileName,
        phase: 'fetching',
      })
    }
  })

  // 1. Fetch all items with concurrency control
  await runWithConcurrency(tasks, concurrency, signal)

  if (signal?.aborted) {
    throw new DOMException('Download aborted by user', 'AbortError')
  }

  // 2. Generate ZIP blob with progress callback
  if (onProgress) {
    onProgress({
      completed: total,
      total,
      percent: 85,
      phase: 'compressing',
    })
  }

  const zipBlob = await zip.generateAsync(
    {
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 4 }, // Level 4 offers ideal speed/compression curve
    },
    (metadata) => {
      if (onProgress) {
        onProgress({
          completed: total,
          total,
          percent: Math.round(80 + (metadata.percent * 0.2)),
          phase: 'compressing',
        })
      }
    }
  )

  if (signal?.aborted) {
    throw new DOMException('Download aborted by user', 'AbortError')
  }

  // 3. Trigger Browser Download
  if (onProgress) {
    onProgress({
      completed: total,
      total,
      percent: 100,
      phase: 'saving',
    })
  }

  const blobUrl = URL.createObjectURL(zipBlob)
  const link = document.createElement('a')
  link.href = blobUrl
  link.download = `${zipFilename.endsWith('.zip') ? zipFilename : `${zipFilename}.zip`}`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(blobUrl)

  return zipBlob
}
