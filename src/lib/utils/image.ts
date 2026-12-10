/**
 * Shrinks a photo IN THE BROWSER before uploading (Phase 3 Q2).
 * Phone photos are often 3–5 MB; cheap phones and mobile data upload a
 * ~300 KB WebP much faster, and the storage bucket accepts at most 2 MB.
 * Uses only the built-in <canvas> — no extra library. Phase 8 banners reuse it.
 */

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // bucket limit (2 MB)

export type CompressedImage = {
  blob: Blob;
  contentType: "image/webp" | "image/jpeg";
  extension: "webp" | "jpg";
};

/** New size that fits inside `maxWidth`, keeping the shape. Never enlarges. */
export function scaledSize(
  width: number,
  height: number,
  maxWidth: number,
): { width: number; height: number } {
  if (width <= maxWidth) return { width, height };
  const scale = maxWidth / width;
  return { width: maxWidth, height: Math.max(1, Math.round(height * scale)) };
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  type: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

export async function compressImage(
  file: File,
  { maxWidth = 1200, targetBytes = 300 * 1024 } = {},
): Promise<CompressedImage> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please choose a photo (JPG, PNG or WebP).");
  }

  // "from-image" respects the phone's rotation info, so photos aren't sideways.
  const bitmap = await createImageBitmap(file, {
    imageOrientation: "from-image",
  });
  const { width, height } = scaledSize(bitmap.width, bitmap.height, maxWidth);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Could not process the photo.");
  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  // Some browsers (older Safari) can't create WebP; they fall back to PNG,
  // which is large — use JPEG for them instead.
  const probe = await canvasToBlob(canvas, "image/webp", 0.8);
  const contentType =
    probe?.type === "image/webp" ? "image/webp" : "image/jpeg";

  // Lower the quality step by step until the photo is small enough.
  let blob: Blob | null = null;
  for (const quality of [0.8, 0.7, 0.6, 0.5, 0.4]) {
    blob = await canvasToBlob(canvas, contentType, quality);
    if (blob && blob.size <= targetBytes) break;
  }

  if (!blob) throw new Error("Could not process the photo.");
  if (blob.size > MAX_UPLOAD_BYTES) {
    throw new Error("This photo is too large. Please choose another one.");
  }

  return {
    blob,
    contentType,
    extension: contentType === "image/webp" ? "webp" : "jpg",
  };
}
