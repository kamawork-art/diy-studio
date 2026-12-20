/**
 * 照片處理模組 photo 1.0.0（#B3 寫；使用者 12-18 同意，#A-52）。
 * 收使用者上傳的照片：檢查、縮小、去掉拍攝資訊（含位置）、回傳可以直接存資料庫的 JPEG，以及送出時的安全標頭。
 * 相依：sharp（由各系統自己安裝）。不連網、不碰資料庫、不碰 LINE。
 */
import sharp from 'sharp';

export interface Photo {
  mime: string;
  data: Buffer;
}

export type PhotoError = 'empty' | 'too_large' | 'bad_type' | 'broken';

/** 看檔頭認圖片種類（不信瀏覽器填的 file.type）。只收 JPG、PNG、WebP。 */
export function sniffImage(b: Uint8Array): 'image/jpeg' | 'image/png' | 'image/webp' | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return 'image/png';
  if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return 'image/webp';
  return null;
}

export interface ShrinkOptions {
  /** 長邊最多幾像素（預設 1600，約 150～300 KB） */
  maxSide?: number;
  /** JPEG 品質（預設 78） */
  quality?: number;
  /** 原圖像素上限，防「解壓縮炸彈」（預設 5000 萬） */
  maxPixels?: number;
}

/** 依拍攝方向轉正、縮小、輸出 JPEG；sharp 預設不帶任何 metadata，所以 EXIF（含 GPS）會被去掉。 */
export async function shrinkPhoto(input: Buffer, o: ShrinkOptions = {}): Promise<Photo> {
  const side = o.maxSide ?? 1600;
  const data = await sharp(input, { limitInputPixels: o.maxPixels ?? 50_000_000 })
    .rotate()
    .resize({ width: side, height: side, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: o.quality ?? 78, mozjpeg: true })
    .toBuffer();
  return { mime: 'image/jpeg', data };
}

export interface UploadOptions extends ShrinkOptions {
  /** 上傳檔案大小上限，位元組（預設 4 MB） */
  maxBytes?: number;
  /** 換掉縮小的做法（測試用；系統若已經有 `shrink` 注入就傳進來） */
  shrink?: (input: Buffer) => Promise<Photo>;
}

/**
 * 一次做完「收上傳的照片」：不是檔案或空的 → empty；太大 → too_large；檔頭不是 JPG／PNG／WebP → bad_type；
 * 打不開、太多像素 → broken；都過了回縮小後的照片。
 * `file` 是表單欄位拿到的值（Blob／File），沒選檔案時網頁表單會送空的 File 或字串，一律當 empty。
 */
export async function processUpload(file: unknown, o: UploadOptions = {}): Promise<{ photo: Photo } | { err: PhotoError }> {
  if (!file || typeof file !== 'object' || typeof (file as Blob).arrayBuffer !== 'function') return { err: 'empty' };
  const blob = file as Blob;
  if (!blob.size) return { err: 'empty' };
  if (blob.size > (o.maxBytes ?? 4 * 1024 * 1024)) return { err: 'too_large' };
  const raw = Buffer.from(await blob.arrayBuffer());
  if (!sniffImage(raw)) return { err: 'bad_type' };
  try {
    return { photo: await (o.shrink ?? ((b) => shrinkPhoto(b, o)))(raw) };
  } catch {
    return { err: 'broken' };
  }
}

/** 一般人看得懂的錯誤說明；`maxMb` 是上限（MB） */
export function photoErrorText(e: PhotoError, maxMb = 4): string {
  if (e === 'too_large') return `照片太大，要在 ${maxMb} MB 以內。`;
  if (e === 'bad_type') return '照片要是 JPG、PNG 或 WebP。';
  if (e === 'broken') return '這張照片打不開，換一張試試。';
  return '請選一張照片。';
}

/**
 * 把存在資料庫的照片送出去時的標頭：固定內容類型、不讓瀏覽器猜（nosniff）、可以快取。
 * `maxAge` 預設一天；`isPublic` 為 false（私人照片）時只讓使用者自己的瀏覽器快取。
 */
export function photoHeaders(mime: string, o: { maxAge?: number; isPublic?: boolean } = {}): Record<string, string> {
  const safe = mime === 'image/png' || mime === 'image/webp' ? mime : 'image/jpeg';
  return {
    'content-type': safe,
    'x-content-type-options': 'nosniff',
    'cache-control': `${o.isPublic === false ? 'private' : 'public'}, max-age=${o.maxAge ?? 86400}`,
  };
}
