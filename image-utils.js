// Babita Food Cart shared image compressor.
// Target: 20–50 KB WebP, 800px maximum, 160px minimum.
(function (root) {
  async function compress(file, options = {}) {
    if (!file || !file.type.startsWith("image/")) throw new Error("Please select an image file");
    if (file.size > 30 * 1024 * 1024) throw new Error("Image must be smaller than 30 MB");

    const maxWidth = options.maxWidth || 800;
    const maxHeight = options.maxHeight || 800;
    const maxKB = options.maxKB || 50;
    const minWidth = options.minWidth || 160;

    const bitmap = await createImageBitmap(file).catch(() => null);
    let width, height;
    if (bitmap) { width = bitmap.width; height = bitmap.height; }
    else {
      const url = URL.createObjectURL(file);
      try {
        const image = await new Promise((resolve, reject) => {
          const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = url;
        });
        width = image.naturalWidth; height = image.naturalHeight;
      } finally { URL.revokeObjectURL(url); }
    }

    let scale = Math.min(1, maxWidth / width, maxHeight / height);
    let blob = null;

    for (const quality of [0.72, 0.62, 0.52, 0.42, 0.32, 0.24]) {
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(minWidth, Math.round(width * scale));
      canvas.height = Math.max(minWidth, Math.round(height * scale));
      const ctx = canvas.getContext("2d", { alpha: false });
      ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (bitmap) ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      else {
        const url = URL.createObjectURL(file);
        try {
          const image = await new Promise((resolve, reject) => {
            const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = url;
          });
          ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
        } finally { URL.revokeObjectURL(url); }
      }

      blob = await new Promise(resolve => canvas.toBlob(resolve, "image/webp", quality));
      if (blob && blob.size <= maxKB * 1024) break;
      scale *= 0.78;
    }

    if (bitmap && bitmap.close) bitmap.close();
    if (!blob) throw new Error("Could not compress image");
    if (blob.size > maxKB * 1024) throw new Error("Please select a simpler/smaller photo");

    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader(); reader.onload = () => resolve(reader.result); reader.onerror = reject; reader.readAsDataURL(blob);
    });

    return { blob, dataUrl, bytes: blob.size, width: Math.round(width * scale), height: Math.round(height * scale) };
  }

  root.BabitaImage = { compress };
})(window);
