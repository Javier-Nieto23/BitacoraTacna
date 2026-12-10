export default class ImageProcessor {
  static DEFAULTS = {
    maxSourceBytes: 12 * 1024 * 1024,
    maxOutputBytes: 700 * 1024,
    maxDimension: 1280,
    initialQuality: 0.78,
    minimumQuality: 0.48,
  };

  static async process(file, options = {}) {
    if (!file) throw new Error('No se seleccionó ninguna imagen.');
    if (!file.type.startsWith('image/')) {
      throw new Error('El archivo seleccionado no es una imagen válida.');
    }

    const config = { ...this.DEFAULTS, ...options };
    if (file.size > config.maxSourceBytes) {
      throw new Error(`La imagen original debe pesar máximo ${this.toMegabytes(config.maxSourceBytes)} MB.`);
    }

    const sourceUrl = URL.createObjectURL(file);
    try {
      const image = await this.loadImage(sourceUrl);
      const scale = Math.min(1, config.maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext('2d', { alpha: false });

      if (!context) throw new Error('El navegador no pudo procesar la imagen.');
      context.drawImage(image, 0, 0, canvas.width, canvas.height);

      let quality = config.initialQuality;
      let dataUrl = canvas.toDataURL('image/jpeg', quality);

      while (this.dataUrlBytes(dataUrl) > config.maxOutputBytes && quality > config.minimumQuality) {
        quality = Math.max(config.minimumQuality, quality - 0.08);
        dataUrl = canvas.toDataURL('image/jpeg', quality);
      }

      if (this.dataUrlBytes(dataUrl) > config.maxOutputBytes) {
        throw new Error(`No se pudo reducir la imagen a ${this.toMegabytes(config.maxOutputBytes)} MB.`);
      }

      canvas.width = 1;
      canvas.height = 1;
      return dataUrl;
    } finally {
      URL.revokeObjectURL(sourceUrl);
    }
  }

  static loadImage(sourceUrl) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onerror = () => reject(new Error('El archivo seleccionado no es una imagen válida.'));
      image.onload = () => resolve(image);
      image.src = sourceUrl;
    });
  }

  static dataUrlBytes(dataUrl) {
    const base64Length = String(dataUrl).split(',', 2)[1]?.length || 0;
    return Math.floor((base64Length * 3) / 4);
  }

  static toMegabytes(bytes) {
    return (bytes / (1024 * 1024)).toFixed(1).replace('.0', '');
  }
}
