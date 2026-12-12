export const MAX_AVATAR_SOURCE_BYTES = 10 * 1024 * 1024;
export class AvatarPreparationError extends Error {}

// Originals never leave the browser. Only the cropped thumbnail is uploaded.
export async function prepareAvatarUpload(file: File): Promise<File> {
  if (!file.size || file.size > MAX_AVATAR_SOURCE_BYTES)
    throw new AvatarPreparationError("请选择不超过 10 MB 的图片。");
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new AvatarPreparationError("请选择 JPG、PNG 或 WebP 图片。");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    await image.decode();
    const { naturalWidth: width, naturalHeight: height } = image;
    if (!width || !height || width * height > 16_000_000)
      throw new AvatarPreparationError(
        "请选择分辨率不超过 1600 万像素的图片。",
      );
    const edge = Math.min(width, height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.min(256, edge);
    const context = canvas.getContext("2d");
    if (!context)
      throw new AvatarPreparationError("无法处理图片，请换一张后重试。");
    context.fillStyle = "#fff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(
      image,
      (width - edge) / 2,
      (height - edge) / 2,
      edge,
      edge,
      0,
      0,
      canvas.width,
      canvas.height,
    );
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", 0.82),
    );
    if (!blob || blob.size > 96 * 1024)
      throw new AvatarPreparationError("图片处理失败，请换一张后重试。");
    return new File([blob], "avatar.jpg", { type: "image/jpeg" });
  } catch (error) {
    if (error instanceof AvatarPreparationError) throw error;
    throw new AvatarPreparationError(
      "无法读取图片，请选择有效的 JPG、PNG 或 WebP 图片。",
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}
