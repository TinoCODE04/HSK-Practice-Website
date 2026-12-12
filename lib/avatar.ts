import sharp from "sharp";

export const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
export const MAX_AVATAR_DATA_URL = 96 * 1024;
const formats: Record<string, string> = {
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};
export class AvatarError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export async function normalizeAvatar(
  bytes: Uint8Array,
  mime: string,
): Promise<string> {
  if (!bytes.byteLength || bytes.byteLength > MAX_AVATAR_BYTES)
    throw new AvatarError("请选择不超过 2 MB 的图片。", 413);
  if (!Object.values(formats).includes(mime))
    throw new AvatarError("请使用 JPG、PNG 或 WebP 图片。", 415);
  try {
    const image = sharp(bytes, {
      limitInputPixels: 16_000_000,
      sequentialRead: true,
      failOn: "warning",
    });
    const metadata = await image.metadata();
    if (
      !metadata.format ||
      formats[metadata.format] !== mime ||
      (metadata.pages || 1) > 1
    )
      throw new AvatarError("请选择真实的静态 JPG、PNG 或 WebP 图片。", 415);
    const buffer = await image
      .rotate()
      .resize(256, 256, { fit: "cover", withoutEnlargement: true })
      .jpeg({ quality: 82, mozjpeg: true })
      .toBuffer();
    const value = `data:image/jpeg;base64,${buffer.toString("base64")}`;
    if (value.length > MAX_AVATAR_DATA_URL)
      throw new AvatarError("图片处理后仍过大，请选择较简单的图片。", 413);
    return value;
  } catch (error) {
    if (error instanceof AvatarError) throw error;
    throw new AvatarError(
      "无法读取这张图片，请选择有效且分辨率不超过 1600 万像素的图片。",
    );
  }
}
