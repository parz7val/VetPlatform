/**
 * Compresses an image file using an offscreen canvas.
 * If file is not an image, returns it unchanged.
 */
export async function compressImage(fileToCompress: File): Promise<File> {
  if (!fileToCompress.type.startsWith('image/')) {
    return fileToCompress
  }

  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onload = (event) => {
      const img = new Image()
      img.onload = () => {
        const maxDim = 1200
        let width = img.width
        let height = img.height

        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width)
            width = maxDim
          } else {
            width = Math.round((width * maxDim) / height)
            height = maxDim
          }
        }

        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height

        const ctx = canvas.getContext('2d')
        if (!ctx) {
          resolve(fileToCompress)
          return
        }

        ctx.drawImage(img, 0, 0, width, height)

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(fileToCompress)
              return
            }
            const compressed = new File([blob], fileToCompress.name, {
              type: 'image/jpeg',
              lastModified: Date.now(),
            })
            resolve(compressed)
          },
          'image/jpeg',
          0.80
        )
      }
      img.onerror = () => resolve(fileToCompress)
      img.src = event.target?.result as string
    }
    reader.onerror = () => resolve(fileToCompress)
    reader.readAsDataURL(fileToCompress)
  })
}
