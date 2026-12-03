// Babita Food Cart shared image compressor.
// Compresses large source images to WebP targeting <=50 KB.
(function (root) {
  async function compress(file, options = {}) {
    if (!file || !file.type.startsWith("image/")) throw new Error("Please select an image file");
    // Allow high-resolution phone/camera images; the compressed output is kept small.
    if (file.size > 100 * 1024 * 1024) throw new Error("Image must be smaller than 100 MB. Please choose a smaller original photo.");

    const maxWidth = options.maxWidth || 800;
    const maxHeight = options.maxHeight || 800;
    const maxKB = options.maxKB || 50;
    const minWidth = options.minWidth || 160;
    const bitmap = await createImageBitmap(file).catch(() => null);
    let width, height;

    if (bitmap) {
      width = bitmap.width;
      height = bitmap.height;
    } else {
      const url = URL.createObjectURL(file);
      try {
        const image = await new Promise((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = reject;
          img.src = url;
        });
        width = image.naturalWidth;
        height = image.naturalHeight;
      } finally {
        URL.revokeObjectURL(url);
      }
    }

    let scale = Math.min(1, maxWidth / width, maxHeight / height);
    let blob = null;

    for (const quality of [0.72, 0.62, 0.52, 0.42, 0.32, 0.24, 0.18, 0.12]) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(minWidth, Math.round(width * scale));
      canvas.height = Math.max(minWidth, Math.round(height * scale));
      const ctx = canvas.getContext("2d", { alpha: false });
      if (!ctx) throw new Error("Image compression is not supported in this browser");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (bitmap) {
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      } else {
        const url = URL.createObjectURL(file);
        try {
          const image = await new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = reject;
            img.src = url;
          });
          ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        } finally {
          URL.revokeObjectURL(url);
        }
      }

      blob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", quality));
      if (blob && blob.size <= maxKB * 1024) break;
      scale *= 0.72;
    }

    if (bitmap && bitmap.close) bitmap.close();
    if (!blob) throw new Error("Could not compress image. Try another image format.");
    if (blob.size > maxKB * 1024) throw new Error("This image could not be reduced below 50 KB. Choose a simpler photo.");

    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });

    return { blob, dataUrl, bytes: blob.size, width: Math.round(width * scale), height: Math.round(height * scale) };
  }

  root.BabitaImage = { compress };
})(window);
