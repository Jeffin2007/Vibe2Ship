/**
 * Client-side image compression utility.
 * Compresses an uploaded image file down to a maximum width to fit safely
 * within Firestore's 1MB document storage size limit.
 */
export function compressImage(file: File, maxWidth = 800): Promise<string> {
  return new Promise((resolve, reject) => {
    // If it's not an image, reject
    if (!file.type.startsWith('image/')) {
      reject(new Error('File is not an image'));
      return;
    }

    const img = new Image();
    const reader = new FileReader();

    reader.onload = (e) => {
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          const scale = Math.min(1, maxWidth / img.width);
          canvas.width = img.width * scale;
          canvas.height = img.height * scale;
          
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(e.target?.result as string); // Fallback to raw base64 if canvas context fails
            return;
          }
          
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          // Compress as JPEG with 70% quality
          const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.7);
          resolve(compressedDataUrl);
        } catch (err) {
          console.warn('Canvas compression failed, falling back to original base64:', err);
          resolve(e.target?.result as string); // Fallback to original Base64 if canvas operations fail
        }
      };
      
      img.onerror = () => {
        reject(new Error('Failed to load image element'));
      };

      img.src = e.target?.result as string;
    };

    reader.onerror = (err) => {
      reject(err);
    };

    reader.readAsDataURL(file);
  });
}
