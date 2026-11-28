import { useEffect, useState } from 'react';
import { getImageDimensionError, inspectImageFile, previewErrorMessage } from './imageUpload';

export default function useImagePreview(file) {
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }

    let active = true;
    let image;
    let url;

    function release() {
      if (image) {
        image.onload = null;
        image.onerror = null;
        image.removeAttribute('src');
        image = null;
      }
      if (url) {
        URL.revokeObjectURL(url);
        url = null;
      }
    }

    function showError(error) {
      if (!active) return;
      release();
      setPreview({ file, error });
    }

    async function prepare() {
      try {
        const { mimeType, error } = await inspectImageFile(file);
        if (!active) return;
        if (error) {
          showError(error);
          return;
        }

        url = URL.createObjectURL(file.slice(0, file.size, mimeType));
        const previewImage = new Image();
        image = previewImage;
        previewImage.onerror = () => showError(previewErrorMessage);
        previewImage.onload = async () => {
          const dimensionError = getImageDimensionError(previewImage.naturalWidth, previewImage.naturalHeight);
          if (dimensionError) {
            showError(dimensionError);
            return;
          }
          try {
            await previewImage.decode();
            if (active) setPreview({ file, url });
          } catch {
            showError(previewErrorMessage);
          }
        };
        previewImage.src = url;
      } catch {
        showError(previewErrorMessage);
      }
    }

    prepare();
    return () => {
      active = false;
      release();
    };
  }, [file]);

  return preview?.file === file ? preview : null;
}
