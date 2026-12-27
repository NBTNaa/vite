/* eslint-disable no-useless-assignment */
// import Hls, {
//   type HlsConfig,
//   type LoaderCallbacks,
//   type LoaderConfiguration,
//   type LoaderContext,
// } from "hls.js";

// const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
// const RAW_MAGIC_V1 = [0x48, 0x50, 0x4b, 0x47, 0x52, 0x41, 0x57, 0x31]; // "HPKGRAW1"
// const RAW_MAGIC_V2 = [0x48, 0x50, 0x4b, 0x47, 0x52, 0x41, 0x57, 0x32]; // "HPKGRAW2"
// const FMP4PK_MAGIC = [0x89, 0x46, 0x4d, 0x50, 0x34, 0x50, 0x4b, 0x01]; // hls.ts
// const RAW_SCAN_LIMIT = 4096;
// const XOR_KEY = 0x5a;
// const XOR_BYTES = 64;
// const DATA_URI_CACHE_LIMIT = 16;

// const FMP4_ROOT_BOXES = new Set([
//   "ftyp",
//   "styp",
//   "moof",
//   "sidx",
//   "prft",
//   "emsg",
//   "free",
// ]);

// const LATIN1 = new TextDecoder("latin1");
// const UTF8 = new TextEncoder();
// const DATA_URI_CACHE = new Map<string, Uint8Array>();

// const B64_LUT = new Int8Array(128).fill(-1);
// {
//   const chars =
//     "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
//   for (let i = 0; i < chars.length; i++) B64_LUT[chars.charCodeAt(i)] = i;
// }

// function paeth(a: number, b: number, c: number): number {
//   const p = a + b - c;
//   const pa = Math.abs(p - a);
//   const pb = Math.abs(p - b);
//   const pc = Math.abs(p - c);
//   return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
// }

// function findBytes(
//   haystack: Uint8Array,
//   needle: readonly number[],
//   start = 0,
//   maxEnd = haystack.byteLength,
// ): number {
//   const first = needle[0]!;
//   const end = Math.min(haystack.byteLength, maxEnd) - needle.length;
//   for (let i = start; i <= end; i++) {
//     if (haystack[i] !== first) continue;
//     let ok = true;
//     for (let j = 1; j < needle.length; j++) {
//       if (haystack[i + j] !== needle[j]) {
//         ok = false;
//         break;
//       }
//     }
//     if (ok) return i;
//   }
//   return -1;
// }

// function isMpegTs(media: Uint8Array): boolean {
//   return (
//     media.byteLength >= 188 &&
//     media[0] === 0x47 &&
//     media.byteLength % 188 === 0 &&
//     (media.byteLength < 189 || media[188] === 0x47)
//   );
// }

// function isFmp4(media: Uint8Array): boolean {
//   if (media.byteLength < 8) return false;
//   const boxSize = new DataView(media.buffer, media.byteOffset, 4).getUint32(
//     0,
//     false,
//   );
//   const fourCC = String.fromCharCode(
//     media[4]!,
//     media[5]!,
//     media[6]!,
//     media[7]!,
//   );
//   return (
//     boxSize >= 8 && boxSize <= media.byteLength && FMP4_ROOT_BOXES.has(fourCC)
//   );
// }

// function validateMedia(media: Uint8Array): ArrayBuffer {
//   if (media.byteLength < 8 || (!isMpegTs(media) && !isFmp4(media))) {
//     throw new Error("Payload không phải MPEG-TS hay fMP4 hợp lệ.");
//   }
//   return media.byteOffset === 0 &&
//     media.byteLength === media.buffer.byteLength &&
//     media.buffer instanceof ArrayBuffer
//     ? media.buffer
//     : media.slice().buffer;
// }

// function unpackFramedPayload(
//   buffer: ArrayBuffer,
//   bytes: Uint8Array,
//   magicPos: number,
//   magicLen: number,
//   hasFlags: boolean,
//   label: string,
// ): ArrayBuffer {
//   const headerLen = magicLen + (hasFlags ? 5 : 4);
//   if (magicPos + headerLen > bytes.byteLength) {
//     throw new Error(`Header ${label} bị cắt cụt.`);
//   }
//   const view = new DataView(buffer);
//   const flags = hasFlags ? bytes[magicPos + magicLen]! : 0;
//   const len = view.getUint32(magicPos + magicLen + (hasFlags ? 1 : 0), false);
//   const payloadStart = magicPos + headerLen;
//   if (len < 8 || payloadStart + len > bytes.byteLength) {
//     throw new Error(`Payload ${label} hỏng (mediaSize=${len}).`);
//   }

//   // Copy 1 lần duy nhất ra ArrayBuffer riêng (offset = 0), rồi giải XOR in-place
//   const payload = bytes.slice(payloadStart, payloadStart + len);
//   if ((flags & 1) !== 0) {
//     for (let i = 0, n = Math.min(XOR_BYTES, payload.byteLength); i < n; i++) {
//       payload[i]! ^= XOR_KEY;
//     }
//   }
//   return validateMedia(payload);
// }

// function decodeBase64Bytes(src: Uint8Array): Uint8Array {
//   const fromB64 = (Uint8Array as { fromBase64?: (str: string) => Uint8Array })
//     .fromBase64;
//   if (typeof fromB64 === "function") return fromB64(LATIN1.decode(src));

//   let start = 0;
//   let end = src.byteLength;
//   while (start < end && src[start]! <= 0x20) start++;
//   while (end > start && src[end - 1]! <= 0x20) end--;

//   const len = end - start;
//   if (len < 2 || (len & 3) !== 0) {
//     const clean = new Uint8Array(len);
//     let n = 0;
//     for (let i = start; i < end; i++) {
//       const c = src[i]!;
//       if (c > 0x20) clean[n++] = c;
//     }
//     return decodeBase64Bytes(clean.subarray(0, n));
//   }

//   let pad = 0;
//   if (src[end - 1] === 0x3d) pad = src[end - 2] === 0x3d ? 2 : 1;
//   const out = new Uint8Array((len >>> 2) * 3 - pad);
//   const fullQuads = end - (pad ? 4 : 0);
//   let o = 0;
//   let i = start;

//   for (; i < fullQuads; i += 4) {
//     const a = B64_LUT[src[i]!]!;
//     const b = B64_LUT[src[i + 1]!]!;
//     const c = B64_LUT[src[i + 2]!]!;
//     const d = B64_LUT[src[i + 3]!]!;
//     out[o++] = (a << 2) | (b >>> 4);
//     out[o++] = ((b & 0x0f) << 4) | (c >>> 2);
//     out[o++] = ((c & 0x03) << 6) | d;
//   }

//   if (pad > 0) {
//     const a = B64_LUT[src[i]!]!;
//     const b = B64_LUT[src[i + 1]!]!;
//     out[o++] = (a << 2) | (b >>> 4);
//     if (pad === 1) {
//       const c = B64_LUT[src[i + 2]!]!;
//       out[o++] = ((b & 0x0f) << 4) | (c >>> 2);
//     }
//   }
//   return out;
// }

// /**
//  * Fast-path 1 lượt cho PNG RGB zlib-stored + filter 0 (do hls-packer tạo):
//  * Đọc thẳng từ khối IDAT vào buffer kết quả, không cấp phát mảng raw trung gian.
//  */
// function unpackStoredRgbPngDirect(
//   compressed: Uint8Array,
//   width: number,
//   height: number,
// ): ArrayBuffer | null {
//   if (compressed.byteLength < 11) return null;
//   const cmf = compressed[0]!;
//   const flg = compressed[1]!;
//   if (
//     (cmf & 0x0f) !== 8 ||
//     (flg & 0x20) !== 0 ||
//     ((cmf << 8) + flg) % 31 !== 0
//   ) {
//     return null;
//   }

//   const stride = width * 3;
//   const rowLen = 1 + stride;
//   if (stride < 4) return null;

//   const header = new Uint8Array(5);
//   let pos = 2;
//   let rawPos = 0;
//   let mediaSize = 0;
//   let out: Uint8Array | null = null;
//   let outPos = 0;

//   while (pos + 5 <= compressed.byteLength) {
//     const hdr = compressed[pos]!;
//     if (((hdr >>> 1) & 0x03) !== 0) return null;

//     const len = compressed[pos + 1]! | (compressed[pos + 2]! << 8);
//     const nlen = compressed[pos + 3]! | (compressed[pos + 4]! << 8);
//     if ((len ^ nlen) !== 0xffff) return null;

//     pos += 5;
//     const blockEnd = pos + len;
//     if (blockEnd > compressed.byteLength) return null;

//     let cur = pos;
//     while (rawPos < 5 && cur < blockEnd) {
//       header[rawPos++] = compressed[cur++]!;
//       if (rawPos === 5) {
//         if (header[0] !== 0) return null;
//         mediaSize =
//           ((header[1]! << 24) |
//             (header[2]! << 16) |
//             (header[3]! << 8) |
//             header[4]!) >>>
//           0;
//         if (mediaSize < 8 || 4 + mediaSize > height * stride) return null;
//         out = new Uint8Array(mediaSize);
//       }
//     }

//     while (cur < blockEnd && out !== null && outPos < mediaSize) {
//       const col = rawPos % rowLen;
//       if (col === 0) {
//         if (compressed[cur] !== 0) return null;
//         cur++;
//         rawPos++;
//         continue;
//       }
//       const take = Math.min(rowLen - col, blockEnd - cur, mediaSize - outPos);
//       out.set(compressed.subarray(cur, cur + take), outPos);
//       outPos += take;
//       cur += take;
//       rawPos += take;
//     }

//     if (out !== null && outPos === mediaSize) {
//       return validateMedia(out);
//     }

//     pos = blockEnd;
//     if ((hdr & 0x01) === 1) break;
//   }

//   return null;
// }

// /** Giải mã PNG fallback khi ảnh đã bị CDN/server nén lại bằng deflate hoặc filter != 0. */
// async function unpackDeflatedPng(
//   compressed: Uint8Array,
//   width: number,
//   height: number,
//   colorType: number,
// ): Promise<ArrayBuffer> {
//   const stream = new Blob([compressed as BlobPart])
//     .stream()
//     .pipeThrough(new DecompressionStream("deflate"));
//   const raw = new Uint8Array(await new Response(stream).arrayBuffer());

//   const bpp = colorType === 6 ? 4 : 3;
//   const stride = width * bpp;
//   const pixels = new Uint8Array(height * stride);

//   for (let y = 0; y < height; y++) {
//     const f = raw[y * (1 + stride)]!;
//     const src = y * (1 + stride) + 1;
//     const dst = y * stride;
//     if (f === 0) {
//       pixels.set(raw.subarray(src, src + stride), dst);
//       continue;
//     }
//     for (let x = 0; x < stride; x++) {
//       const v = raw[src + x]!;
//       const a = x >= bpp ? pixels[dst + x - bpp]! : 0;
//       const b = y > 0 ? pixels[dst - stride + x]! : 0;
//       const c = x >= bpp && y > 0 ? pixels[dst - stride + x - bpp]! : 0;
//       pixels[dst + x] =
//         f === 1
//           ? (v + a) & 0xff
//           : f === 2
//             ? (v + b) & 0xff
//             : f === 3
//               ? (v + ((a + b) >>> 1)) & 0xff
//               : (v + paeth(a, b, c)) & 0xff;
//     }
//   }

//   let rgb = pixels;
//   if (colorType === 6) {
//     rgb = new Uint8Array(width * height * 3);
//     for (let s = 0, d = 0; s < pixels.length; s += 4, d += 3) {
//       rgb[d] = pixels[s]!;
//       rgb[d + 1] = pixels[s + 1]!;
//       rgb[d + 2] = pixels[s + 2]!;
//     }
//   }

//   const mediaSize = new DataView(rgb.buffer, rgb.byteOffset, 4).getUint32(
//     0,
//     false,
//   );
//   if (mediaSize < 8 || 4 + mediaSize > rgb.byteLength) {
//     throw new Error(`Header PNG hỏng (mediaSize=${mediaSize}).`);
//   }
//   return validateMedia(rgb.subarray(4, 4 + mediaSize));
// }

// function parsePngForUnpack(
//   buffer: ArrayBuffer,
// ): ArrayBuffer | Promise<ArrayBuffer> {
//   const bytes = new Uint8Array(buffer);
//   const view = new DataView(buffer);
//   let offset = 8;
//   let width = 0;
//   let height = 0;
//   let colorType = 0;
//   const chunks: Uint8Array[] = [];
//   let total = 0;

//   while (offset + 12 <= bytes.byteLength) {
//     const len = view.getUint32(offset, false);
//     const type =
//       (bytes[offset + 4]! << 24) |
//       (bytes[offset + 5]! << 16) |
//       (bytes[offset + 6]! << 8) |
//       bytes[offset + 7]!;
//     const start = offset + 8;
//     const end = start + len;
//     if (end + 4 > bytes.byteLength) break;

//     if (type === 0x49484452) {
//       // IHDR
//       width = view.getUint32(start, false);
//       height = view.getUint32(start + 4, false);
//       colorType = bytes[start + 9]!;
//     } else if (type === 0x49444154) {
//       // IDAT
//       chunks.push(bytes.subarray(start, end));
//       total += len;
//     } else if (type === 0x49454e44) {
//       // IEND
//       break;
//     }
//     offset = end + 4;
//   }

//   if (colorType !== 2 && colorType !== 6) {
//     throw new Error(`PNG colorType=${colorType} không hỗ trợ.`);
//   }

//   const compressed =
//     chunks.length === 1
//       ? chunks[0]!
//       : (() => {
//           const out = new Uint8Array(total);
//           let pos = 0;
//           for (const c of chunks) {
//             out.set(c, pos);
//             pos += c.byteLength;
//           }
//           return out;
//         })();

//   if (colorType === 2) {
//     const fast = unpackStoredRgbPngDirect(compressed, width, height);
//     if (fast) return fast;
//   }
//   return unpackDeflatedPng(compressed, width, height, colorType);
// }

// /**
//  * Tự động giải mã PNG / HTML / CSS / JS (raw-v2+xor, raw-v1, fmp4pk, base64) hoặc fMP4/MPEG-TS thuần.
//  * Trả về ArrayBuffer đồng bộ trên 99% trường hợp để giảm độ trễ tối đa khi load và tua.
//  */
// export function unpackSegmentFast(
//   buffer: ArrayBuffer,
// ): ArrayBuffer | Promise<ArrayBuffer> {
//   const b = new Uint8Array(buffer);

//   // 1. PNG
//   if (b.byteLength >= 8 && PNG_SIG.every((v, i) => b[i] === v)) {
//     return parsePngForUnpack(buffer);
//   }

//   // 2. fMP4 / MPEG-TS thuần (vd: init.mp4)
//   if (isMpegTs(b) || isFmp4(b)) {
//     return buffer;
//   }

//   // 3. Raw envelope v2 (HPKGRAW2 + tùy chọn XOR 64 byte đầu)
//   const v2Pos = findBytes(b, RAW_MAGIC_V2, 0, RAW_SCAN_LIMIT);
//   if (v2Pos >= 0) {
//     return unpackFramedPayload(
//       buffer,
//       b,
//       v2Pos,
//       RAW_MAGIC_V2.length,
//       true,
//       "HPKGRAW2",
//     );
//   }

//   // 4. Tương thích chéo hls.ts (FMP4PK + tùy chọn XOR 64 byte đầu)
//   const fmp4PkPos = findBytes(b, FMP4PK_MAGIC, 0, RAW_SCAN_LIMIT);
//   if (fmp4PkPos >= 0) {
//     return unpackFramedPayload(
//       buffer,
//       b,
//       fmp4PkPos,
//       FMP4PK_MAGIC.length,
//       true,
//       "FMP4PK",
//     );
//   }

//   // 5. Raw envelope v1 cũ (HPKGRAW1)
//   const v1Pos = findBytes(b, RAW_MAGIC_V1, 0, RAW_SCAN_LIMIT);
//   if (v1Pos >= 0) {
//     return unpackFramedPayload(
//       buffer,
//       b,
//       v1Pos,
//       RAW_MAGIC_V1.length,
//       false,
//       "HPKGRAW1",
//     );
//   }

//   // 6. Base64 envelope (HTML / CSS / JS --embed base64)
//   const head = LATIN1.decode(b.subarray(0, Math.min(b.byteLength, 1024)));

//   const htmlMatch = /<script[^>]*\bdata-hls=["']?b64["']?[^>]*>/i.exec(head);
//   if (htmlMatch) {
//     const start = htmlMatch.index + htmlMatch[0].length;
//     const end = b.indexOf(0x3c, start);
//     if (end < 0) throw new Error("File HTML thiếu thẻ đóng </script>.");
//     return validateMedia(decodeBase64Bytes(b.subarray(start, end)));
//   }

//   const cssMatch = /:root\s*\{\s*--hls\s*:\s*(["'])/.exec(head);
//   if (cssMatch) {
//     const quoteByte = cssMatch[1] === "'" ? 0x27 : 0x22;
//     const start = cssMatch.index + cssMatch[0].length;
//     const end = b.indexOf(quoteByte, start);
//     if (end < 0) throw new Error("File CSS thiếu dấu đóng chuỗi Base64.");
//     return validateMedia(decodeBase64Bytes(b.subarray(start, end)));
//   }

//   const jsMatch = /(?:self\.__hls\s*=|\/\*HPKGB64\*\/)\s*(["'])/.exec(head);
//   if (jsMatch) {
//     const quoteByte = jsMatch[1] === "'" ? 0x27 : 0x22;
//     const start = jsMatch.index + jsMatch[0].length;
//     const end = b.indexOf(quoteByte, start);
//     if (end < 0) throw new Error("File JS thiếu dấu đóng chuỗi Base64.");
//     return validateMedia(decodeBase64Bytes(b.subarray(start, end)));
//   }

//   if (/^\s*(?:<!doctype\s+html|<html\b)/i.test(head)) {
//     throw new Error(
//       "Phản hồi HTML không chứa segment hợp lệ (kiểm tra 404/WAF).",
//     );
//   }

//   throw new Error("Không nhận diện được định dạng segment.");
// }

// export async function unpackSegment(buffer: ArrayBuffer): Promise<ArrayBuffer> {
//   return unpackSegmentFast(buffer);
// }

// export const unpackSegmentToTs = unpackSegment;

// /**
//  * Giải mã trực tiếp data:video/mp4;base64,... (init.mp4) không cần qua XHR,
//  * có cache và luôn trả bản ArrayBuffer độc lập để an toàn với Web Worker transfer.
//  */
// function decodeDataUri(url: string): ArrayBuffer | null {
//   const cached = DATA_URI_CACHE.get(url);
//   if (cached) return cached.slice().buffer;

//   const idx = url.indexOf(";base64,");
//   if (idx < 0) return null;
//   const bytes = decodeBase64Bytes(UTF8.encode(url.slice(idx + 8)));
//   const valid = validateMedia(bytes);

//   if (DATA_URI_CACHE.size >= DATA_URI_CACHE_LIMIT) {
//     const oldest = DATA_URI_CACHE.keys().next().value;
//     if (oldest !== undefined) DATA_URI_CACHE.delete(oldest);
//   }
//   DATA_URI_CACHE.set(url, new Uint8Array(valid));
//   return valid.slice(0);
// }

// /** Fragment Loader tối ưu tốc độ: sync fast-path + cached data URI + chống race khi tua nhanh. */
// export class ImageFragmentLoader extends Hls.DefaultConfig.loader {
//   private loadSeq = 0;

//   override abort() {
//     this.loadSeq++;
//     super.abort();
//   }

//   override destroy() {
//     this.loadSeq++;
//     super.destroy();
//   }

//   override load(
//     context: LoaderContext,
//     config: LoaderConfiguration,
//     callbacks: LoaderCallbacks<LoaderContext>,
//   ) {
//     const reqId = ++this.loadSeq;

//     // Tránh XHR overhead & lỗi CSP khi tải #EXT-X-MAP data: URI
//     if (context.url.startsWith("data:")) {
//       const now = performance.now();
//       try {
//         const data = decodeDataUri(context.url);
//         if (data) {
//           this.stats.aborted = false;
//           this.stats.loading = { start: now, first: now, end: now };
//           this.stats.loaded = data.byteLength;
//           this.stats.total = data.byteLength;
//           queueMicrotask(() => {
//             if (reqId !== this.loadSeq) return;
//             callbacks.onSuccess(
//               { url: context.url, data },
//               this.stats,
//               context,
//               null,
//             );
//           });
//           return;
//         }
//       } catch (err) {
//         queueMicrotask(() => {
//           if (reqId !== this.loadSeq) return;
//           callbacks.onError(
//             {
//               code: 0,
//               text: err instanceof Error ? err.message : "Invalid data URI",
//             },
//             context,
//             null,
//             this.stats,
//           );
//         });
//         return;
//       }
//     }

//     const origOnSuccess = callbacks.onSuccess;
//     const origOnError = callbacks.onError;
//     const origOnProgress = callbacks.onProgress;

//     super.load(context, config, {
//       ...callbacks,
//       // Không forward raw bytes khi chưa unpack để tránh hls.js parse sớm dữ liệu bị bọc
//       onProgress: origOnProgress
//         ? (stats, ctx, _data, networkDetails) => {
//             if (reqId !== this.loadSeq) return;
//             origOnProgress(stats, ctx, undefined as never, networkDetails);
//           }
//         : undefined,
//       onSuccess: (response, stats, ctx, networkDetails) => {
//         if (reqId !== this.loadSeq) return;
//         const data = response.data;
//         if (!(data instanceof ArrayBuffer)) {
//           origOnSuccess(response, stats, ctx, networkDetails);
//           return;
//         }

//         const finish = (unpacked: ArrayBuffer) => {
//           if (reqId !== this.loadSeq) return;
//           response.data = unpacked;
//           origOnSuccess(response, stats, ctx, networkDetails);
//         };

//         const fail = (err: unknown) => {
//           if (reqId !== this.loadSeq) return;
//           origOnError(
//             {
//               code: 0,
//               text: err instanceof Error ? err.message : "Unpack failed",
//             },
//             ctx,
//             networkDetails,
//             stats,
//           );
//         };

//         try {
//           const result = unpackSegmentFast(data);
//           if (result instanceof Promise) {
//             result.then(finish, fail);
//           } else {
//             finish(result);
//           }
//         } catch (err) {
//           fail(err);
//         }
//       },
//     });
//   }
// }

// export const PackedFragmentLoader = ImageFragmentLoader;

// /**
//  * Khởi tạo HLS player tối ưu khởi động nhanh (TTFF thấp), tua mượt với --seg/--kf và tự phục hồi lỗi.
//  */
// // export function attachImageHlsPlayer(
// //   video: HTMLVideoElement,
// //   srcUrl: string,
// //   extraConfig?: Partial<HlsConfig>,
// // ): Hls {
// //   video.disableRemotePlayback = true;
// //   video.playsInline = true;

// //   if (!Hls.isSupported()) {
// //     throw new Error("Trình duyệt không hỗ trợ MSE/ManagedMediaSource.");
// //   }

// //   const hls = new Hls({
// //     // eslint-disable-next-line @typescript-eslint/no-explicit-any
// //     fLoader: ImageFragmentLoader as any,
// //     preferManagedMediaSource: true,
// //     enableWorker: true,
// //     progressive: false,
// //     lowLatencyMode: false,
// //     startLevel: -1,
// //     capLevelToPlayerSize: true,
// //     startFragPrefetch: true,
// //     maxBufferLength: 16,
// //     maxMaxBufferLength: 32,
// //     backBufferLength: 30,
// //     maxBufferHole: 0.3,
// //     maxFragLookUpTolerance: 0.2,
// //     highBufferWatchdogPeriod: 1,
// //     nudgeOffset: 0.1,
// //     nudgeMaxRetry: 5,
// //     fragLoadingMaxRetry: 4,
// //     fragLoadingRetryDelay: 300,
// //     ...extraConfig,
// //   });

// //   let mediaRecoveryAt = 0;
// //   let networkRetries = 0;

// //   hls.on(Hls.Events.MANIFEST_PARSED, () => {
// //     networkRetries = 0;
// //   });

// //   hls.on(Hls.Events.ERROR, (_event, data) => {
// //     if (!data.fatal) return;

// //     if (data.type === Hls.ErrorTypes.NETWORK_ERROR && networkRetries < 3) {
// //       networkRetries++;
// //       hls.startLoad();
// //       return;
// //     }

// //     if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
// //       const now = performance.now();
// //       if (now - mediaRecoveryAt > 3000) {
// //         mediaRecoveryAt = now;
// //         hls.recoverMediaError();
// //         return;
// //       }
// //     }

// //     console.error("[HLS fatal]", {
// //       type: data.type,
// //       details: data.details,
// //       url: data.frag?.url ?? data.context?.url,
// //       error: data.error?.message,
// //     });
// //   });

// //   hls.loadSource(srcUrl);
// //   hls.attachMedia(video);
// //   return hls;
// // }

// const PHOTOS_ORIGIN = "https://photos.tnflow.shop";

// export function attachImageHlsPlayer(
//   video: HTMLVideoElement,
//   srcUrl: string,
//   extraConfig?: Partial<HlsConfig>,
// ): Hls {
//   video.disableRemotePlayback = true;
//   video.playsInline = true;

//   if (!Hls.isSupported()) {
//     throw new Error("Trình duyệt không hỗ trợ MSE/ManagedMediaSource.");
//   }

//   const hls = new Hls({
//     // eslint-disable-next-line @typescript-eslint/no-explicit-any
//     fLoader: ImageFragmentLoader as any,
//     xhrSetup(xhr, url) {
//       if (url.startsWith(PHOTOS_ORIGIN)) {
//         xhr.withCredentials = true;
//       }
//     },
//     preferManagedMediaSource: true,
//     enableWorker: true,
//     progressive: false,
//     lowLatencyMode: false,
//     startLevel: -1,
//     capLevelToPlayerSize: true,
//     startFragPrefetch: true,
//     maxBufferLength: 16,
//     maxMaxBufferLength: 32,
//     backBufferLength: 30,
//     maxBufferHole: 0.3,
//     maxFragLookUpTolerance: 0.2,
//     highBufferWatchdogPeriod: 1,
//     nudgeOffset: 0.1,
//     nudgeMaxRetry: 5,
//     fragLoadingMaxRetry: 4,
//     fragLoadingRetryDelay: 300,
//     ...extraConfig,
//   });

//   let mediaRecoveryAt = 0;
//   let networkRetries = 0;

//   hls.on(Hls.Events.MANIFEST_PARSED, () => {
//     networkRetries = 0;
//   });

//   hls.on(Hls.Events.ERROR, (_event, data) => {
//     if (!data.fatal) return;

//     if (data.type === Hls.ErrorTypes.NETWORK_ERROR && networkRetries < 3) {
//       networkRetries++;
//       const status = data.response?.code;
//       const ensure = (
//         window as { __ensureClearance?: (force?: boolean) => Promise<unknown> }
//       ).__ensureClearance;

//       // Khi WAF chặn cross-origin XHR (403 không có CORS), xhr.status sẽ là 0 hoặc 403
//       if ((status === 403 || status === 0) && ensure) {
//         ensure(true)
//           .then(() => hls.startLoad())
//           .catch((err) => console.error("[Turnstile refresh]", err));
//         return;
//       }

//       hls.startLoad();
//       return;
//     }

//     if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
//       const now = performance.now();
//       if (now - mediaRecoveryAt > 3000) {
//         mediaRecoveryAt = now;
//         hls.recoverMediaError();
//         return;
//       }
//     }

//     console.error("[HLS fatal]", {
//       type: data.type,
//       details: data.details,
//       url: data.frag?.url ?? data.context?.url,
//       error: data.error?.message,
//     });
//   });

//   hls.loadSource(srcUrl);
//   hls.attachMedia(video);
//   return hls;
// }

// export const attachPackedHlsPlayer = attachImageHlsPlayer;
import Hls, {
  type HlsConfig,
  type LoaderCallbacks,
  type LoaderConfiguration,
  type LoaderContext,
} from "hls.js";

const PHOTOS_ORIGIN = "https://photos.tnflow.shop";

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const RAW_MAGIC_V1 = [0x48, 0x50, 0x4b, 0x47, 0x52, 0x41, 0x57, 0x31]; // "HPKGRAW1"
const RAW_MAGIC_V2 = [0x48, 0x50, 0x4b, 0x47, 0x52, 0x41, 0x57, 0x32]; // "HPKGRAW2"
const FMP4PK_MAGIC = [0x89, 0x46, 0x4d, 0x50, 0x34, 0x50, 0x4b, 0x01]; // hls.ts
const RAW_SCAN_LIMIT = 4096;
const XOR_KEY = 0x5a;
const XOR_BYTES = 64;
const DATA_URI_CACHE_LIMIT = 16;

const FMP4_ROOT_BOXES = new Set([
  "ftyp",
  "styp",
  "moof",
  "sidx",
  "prft",
  "emsg",
  "free",
]);

const LATIN1 = new TextDecoder("latin1");
const UTF8 = new TextEncoder();
const DATA_URI_CACHE = new Map<string, Uint8Array>();

const B64_LUT = new Int8Array(128).fill(-1);
{
  const chars =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
  for (let i = 0; i < chars.length; i++) B64_LUT[chars.charCodeAt(i)] = i;
}

type ClearanceFn = (force?: boolean) => Promise<unknown>;

function getEnsureClearance(): ClearanceFn | undefined {
  if (typeof window === "undefined") return undefined;
  return (window as { __ensureClearance?: ClearanceFn }).__ensureClearance;
}

function paeth(a: number, b: number, c: number): number {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

function findBytes(
  haystack: Uint8Array,
  needle: readonly number[],
  start = 0,
  maxEnd = haystack.byteLength,
): number {
  const first = needle[0]!;
  const end = Math.min(haystack.byteLength, maxEnd) - needle.length;
  for (let i = start; i <= end; i++) {
    if (haystack[i] !== first) continue;
    let ok = true;
    for (let j = 1; j < needle.length; j++) {
      if (haystack[i + j] !== needle[j]) {
        ok = false;
        break;
      }
    }
    if (ok) return i;
  }
  return -1;
}

function isMpegTs(media: Uint8Array): boolean {
  return (
    media.byteLength >= 188 &&
    media[0] === 0x47 &&
    media.byteLength % 188 === 0 &&
    (media.byteLength < 189 || media[188] === 0x47)
  );
}

function isFmp4(media: Uint8Array): boolean {
  if (media.byteLength < 8) return false;
  const boxSize = new DataView(media.buffer, media.byteOffset, 4).getUint32(
    0,
    false,
  );
  const fourCC = String.fromCharCode(
    media[4]!,
    media[5]!,
    media[6]!,
    media[7]!,
  );
  return (
    boxSize >= 8 && boxSize <= media.byteLength && FMP4_ROOT_BOXES.has(fourCC)
  );
}

function validateMedia(media: Uint8Array): ArrayBuffer {
  if (media.byteLength < 8 || (!isMpegTs(media) && !isFmp4(media))) {
    throw new Error("Payload không phải MPEG-TS hay fMP4 hợp lệ.");
  }
  return media.byteOffset === 0 &&
    media.byteLength === media.buffer.byteLength &&
    media.buffer instanceof ArrayBuffer
    ? media.buffer
    : media.slice().buffer;
}

function unpackFramedPayload(
  buffer: ArrayBuffer,
  bytes: Uint8Array,
  magicPos: number,
  magicLen: number,
  hasFlags: boolean,
  label: string,
): ArrayBuffer {
  const headerLen = magicLen + (hasFlags ? 5 : 4);
  if (magicPos + headerLen > bytes.byteLength) {
    throw new Error(`Header ${label} bị cắt cụt.`);
  }
  const view = new DataView(buffer);
  const flags = hasFlags ? bytes[magicPos + magicLen]! : 0;
  const len = view.getUint32(magicPos + magicLen + (hasFlags ? 1 : 0), false);
  const payloadStart = magicPos + headerLen;
  if (len < 8 || payloadStart + len > bytes.byteLength) {
    throw new Error(`Payload ${label} hỏng (mediaSize=${len}).`);
  }

  // Copy 1 lần duy nhất ra ArrayBuffer riêng (offset = 0), rồi giải XOR in-place
  const payload = bytes.slice(payloadStart, payloadStart + len);
  if ((flags & 1) !== 0) {
    for (let i = 0, n = Math.min(XOR_BYTES, payload.byteLength); i < n; i++) {
      payload[i]! ^= XOR_KEY;
    }
  }
  return validateMedia(payload);
}

function decodeBase64Bytes(src: Uint8Array): Uint8Array {
  const fromB64 = (Uint8Array as { fromBase64?: (str: string) => Uint8Array })
    .fromBase64;
  if (typeof fromB64 === "function") return fromB64(LATIN1.decode(src));

  let start = 0;
  let end = src.byteLength;
  while (start < end && src[start]! <= 0x20) start++;
  while (end > start && src[end - 1]! <= 0x20) end--;

  const len = end - start;
  if (len < 2 || (len & 3) !== 0) {
    const clean = new Uint8Array(len);
    let n = 0;
    for (let i = start; i < end; i++) {
      const c = src[i]!;
      if (c > 0x20) clean[n++] = c;
    }
    return decodeBase64Bytes(clean.subarray(0, n));
  }

  let pad = 0;
  if (src[end - 1] === 0x3d) pad = src[end - 2] === 0x3d ? 2 : 1;
  const out = new Uint8Array((len >>> 2) * 3 - pad);
  const fullQuads = end - (pad ? 4 : 0);
  let outIdx = 0;
  let i = start;

  for (; i < fullQuads; i += 4) {
    const a = B64_LUT[src[i]!]!;
    const b = B64_LUT[src[i + 1]!]!;
    const c = B64_LUT[src[i + 2]!]!;
    const d = B64_LUT[src[i + 3]!]!;
    out[outIdx] = (a << 2) | (b >>> 4);
    out[outIdx + 1] = ((b & 0x0f) << 4) | (c >>> 2);
    out[outIdx + 2] = ((c & 0x03) << 6) | d;
    outIdx += 3;
  }

  if (pad > 0) {
    const a = B64_LUT[src[i]!]!;
    const b = B64_LUT[src[i + 1]!]!;
    out[outIdx] = (a << 2) | (b >>> 4);
    outIdx += 1;
    if (pad === 1) {
      const c = B64_LUT[src[i + 2]!]!;
      out[outIdx] = ((b & 0x0f) << 4) | (c >>> 2);
      outIdx += 1;
    }
  }
  return out;
}

/**
 * Fast-path 1 lượt cho PNG RGB zlib-stored + filter 0 (do hls-packer tạo):
 * Đọc thẳng từ khối IDAT vào buffer kết quả, không cấp phát mảng raw trung gian.
 */
function unpackStoredRgbPngDirect(
  compressed: Uint8Array,
  width: number,
  height: number,
): ArrayBuffer | null {
  if (compressed.byteLength < 11) return null;
  const cmf = compressed[0]!;
  const flg = compressed[1]!;
  if (
    (cmf & 0x0f) !== 8 ||
    (flg & 0x20) !== 0 ||
    ((cmf << 8) + flg) % 31 !== 0
  ) {
    return null;
  }

  const stride = width * 3;
  const rowLen = 1 + stride;
  if (stride < 4) return null;

  const header = new Uint8Array(5);
  let pos = 2;
  let rawPos = 0;
  let mediaSize = 0;
  let out: Uint8Array | null = null;
  let outPos = 0;

  while (pos + 5 <= compressed.byteLength) {
    const hdr = compressed[pos]!;
    if (((hdr >>> 1) & 0x03) !== 0) return null;

    const len = compressed[pos + 1]! | (compressed[pos + 2]! << 8);
    const nlen = compressed[pos + 3]! | (compressed[pos + 4]! << 8);
    if ((len ^ nlen) !== 0xffff) return null;

    pos += 5;
    const blockEnd = pos + len;
    if (blockEnd > compressed.byteLength) return null;

    let cur = pos;
    while (rawPos < 5 && cur < blockEnd) {
      header[rawPos++] = compressed[cur++]!;
      if (rawPos === 5) {
        if (header[0] !== 0) return null;
        mediaSize =
          ((header[1]! << 24) |
            (header[2]! << 16) |
            (header[3]! << 8) |
            header[4]!) >>>
          0;
        if (mediaSize < 8 || 4 + mediaSize > height * stride) return null;
        out = new Uint8Array(mediaSize);
      }
    }

    while (cur < blockEnd && out !== null && outPos < mediaSize) {
      const col = rawPos % rowLen;
      if (col === 0) {
        if (compressed[cur] !== 0) return null;
        cur++;
        rawPos++;
        continue;
      }
      const take = Math.min(rowLen - col, blockEnd - cur, mediaSize - outPos);
      out.set(compressed.subarray(cur, cur + take), outPos);
      outPos += take;
      cur += take;
      rawPos += take;
    }

    if (out !== null && outPos === mediaSize) {
      return validateMedia(out);
    }

    pos = blockEnd;
    if ((hdr & 0x01) === 1) break;
  }

  return null;
}

/** Giải mã PNG fallback khi ảnh đã bị CDN/server nén lại bằng deflate hoặc filter != 0. */
async function unpackDeflatedPng(
  compressed: Uint8Array,
  width: number,
  height: number,
  colorType: number,
): Promise<ArrayBuffer> {
  const stream = new Blob([compressed as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream("deflate"));
  const raw = new Uint8Array(await new Response(stream).arrayBuffer());

  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const pixels = new Uint8Array(height * stride);

  for (let y = 0; y < height; y++) {
    const f = raw[y * (1 + stride)]!;
    const src = y * (1 + stride) + 1;
    const dst = y * stride;
    if (f === 0) {
      pixels.set(raw.subarray(src, src + stride), dst);
      continue;
    }
    for (let x = 0; x < stride; x++) {
      const v = raw[src + x]!;
      const a = x >= bpp ? pixels[dst + x - bpp]! : 0;
      const b = y > 0 ? pixels[dst - stride + x]! : 0;
      const c = x >= bpp && y > 0 ? pixels[dst - stride + x - bpp]! : 0;
      pixels[dst + x] =
        f === 1
          ? (v + a) & 0xff
          : f === 2
            ? (v + b) & 0xff
            : f === 3
              ? (v + ((a + b) >>> 1)) & 0xff
              : (v + paeth(a, b, c)) & 0xff;
    }
  }

  let rgb = pixels;
  if (colorType === 6) {
    rgb = new Uint8Array(width * height * 3);
    for (let s = 0, d = 0; s < pixels.length; s += 4, d += 3) {
      rgb[d] = pixels[s]!;
      rgb[d + 1] = pixels[s + 1]!;
      rgb[d + 2] = pixels[s + 2]!;
    }
  }

  const mediaSize = new DataView(rgb.buffer, rgb.byteOffset, 4).getUint32(
    0,
    false,
  );
  if (mediaSize < 8 || 4 + mediaSize > rgb.byteLength) {
    throw new Error(`Header PNG hỏng (mediaSize=${mediaSize}).`);
  }
  return validateMedia(rgb.subarray(4, 4 + mediaSize));
}

function parsePngForUnpack(
  buffer: ArrayBuffer,
): ArrayBuffer | Promise<ArrayBuffer> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  let offset = 8;
  let width = 0;
  let height = 0;
  let colorType = 0;
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (offset + 12 <= bytes.byteLength) {
    const len = view.getUint32(offset, false);
    const type =
      (bytes[offset + 4]! << 24) |
      (bytes[offset + 5]! << 16) |
      (bytes[offset + 6]! << 8) |
      bytes[offset + 7]!;
    const start = offset + 8;
    const end = start + len;
    if (end + 4 > bytes.byteLength) break;

    if (type === 0x49484452) {
      // IHDR
      width = view.getUint32(start, false);
      height = view.getUint32(start + 4, false);
      colorType = bytes[start + 9]!;
    } else if (type === 0x49444154) {
      // IDAT
      chunks.push(bytes.subarray(start, end));
      total += len;
    } else if (type === 0x49454e44) {
      // IEND
      break;
    }
    offset = end + 4;
  }

  if (colorType !== 2 && colorType !== 6) {
    throw new Error(`PNG colorType=${colorType} không hỗ trợ.`);
  }

  const compressed =
    chunks.length === 1
      ? chunks[0]!
      : (() => {
          const out = new Uint8Array(total);
          let pos = 0;
          for (const c of chunks) {
            out.set(c, pos);
            pos += c.byteLength;
          }
          return out;
        })();

  if (colorType === 2) {
    const fast = unpackStoredRgbPngDirect(compressed, width, height);
    if (fast) return fast;
  }
  return unpackDeflatedPng(compressed, width, height, colorType);
}

/**
 * Tự động giải mã PNG / HTML / CSS / JS (raw-v2+xor, raw-v1, fmp4pk, base64) hoặc fMP4/MPEG-TS thuần.
 * Trả về ArrayBuffer đồng bộ trên 99% trường hợp để giảm độ trễ tối đa khi load và tua.
 */
export function unpackSegmentFast(
  buffer: ArrayBuffer,
): ArrayBuffer | Promise<ArrayBuffer> {
  const b = new Uint8Array(buffer);

  // 1. PNG
  if (b.byteLength >= 8 && PNG_SIG.every((v, i) => b[i] === v)) {
    return parsePngForUnpack(buffer);
  }

  // 2. fMP4 / MPEG-TS thuần (vd: init.mp4)
  if (isMpegTs(b) || isFmp4(b)) {
    return buffer;
  }

  // 3. Raw envelope v2 (HPKGRAW2 + tùy chọn XOR 64 byte đầu)
  const v2Pos = findBytes(b, RAW_MAGIC_V2, 0, RAW_SCAN_LIMIT);
  if (v2Pos >= 0) {
    return unpackFramedPayload(
      buffer,
      b,
      v2Pos,
      RAW_MAGIC_V2.length,
      true,
      "HPKGRAW2",
    );
  }

  // 4. Tương thích chéo hls.ts (FMP4PK + tùy chọn XOR 64 byte đầu)
  const fmp4PkPos = findBytes(b, FMP4PK_MAGIC, 0, RAW_SCAN_LIMIT);
  if (fmp4PkPos >= 0) {
    return unpackFramedPayload(
      buffer,
      b,
      fmp4PkPos,
      FMP4PK_MAGIC.length,
      true,
      "FMP4PK",
    );
  }

  // 5. Raw envelope v1 cũ (HPKGRAW1)
  const v1Pos = findBytes(b, RAW_MAGIC_V1, 0, RAW_SCAN_LIMIT);
  if (v1Pos >= 0) {
    return unpackFramedPayload(
      buffer,
      b,
      v1Pos,
      RAW_MAGIC_V1.length,
      false,
      "HPKGRAW1",
    );
  }

  // 6. Base64 envelope (HTML / CSS / JS --embed base64)
  const head = LATIN1.decode(b.subarray(0, Math.min(b.byteLength, 1024)));

  const htmlMatch = /<script[^>]*\bdata-hls=["']?b64["']?[^>]*>/i.exec(head);
  if (htmlMatch) {
    const start = htmlMatch.index + htmlMatch[0].length;
    const end = b.indexOf(0x3c, start);
    if (end < 0) throw new Error("File HTML thiếu thẻ đóng </script>.");
    return validateMedia(decodeBase64Bytes(b.subarray(start, end)));
  }

  const cssMatch = /:root\s*\{\s*--hls\s*:\s*(["'])/.exec(head);
  if (cssMatch) {
    const quoteByte = cssMatch[1] === "'" ? 0x27 : 0x22;
    const start = cssMatch.index + cssMatch[0].length;
    const end = b.indexOf(quoteByte, start);
    if (end < 0) throw new Error("File CSS thiếu dấu đóng chuỗi Base64.");
    return validateMedia(decodeBase64Bytes(b.subarray(start, end)));
  }

  const jsMatch = /(?:self\.__hls\s*=|\/\*HPKGB64\*\/)\s*(["'])/.exec(head);
  if (jsMatch) {
    const quoteByte = jsMatch[1] === "'" ? 0x27 : 0x22;
    const start = jsMatch.index + jsMatch[0].length;
    const end = b.indexOf(quoteByte, start);
    if (end < 0) throw new Error("File JS thiếu dấu đóng chuỗi Base64.");
    return validateMedia(decodeBase64Bytes(b.subarray(start, end)));
  }

  if (/^\s*(?:<!doctype\s+html|<html\b)/i.test(head)) {
    throw new Error(
      "Phản hồi HTML không chứa segment hợp lệ (kiểm tra 404/WAF).",
    );
  }

  throw new Error("Không nhận diện được định dạng segment.");
}

export async function unpackSegment(buffer: ArrayBuffer): Promise<ArrayBuffer> {
  return unpackSegmentFast(buffer);
}

export const unpackSegmentToTs = unpackSegment;

/**
 * Giải mã trực tiếp data:video/mp4;base64,... (init.mp4) không cần qua XHR,
 * có cache và luôn trả bản ArrayBuffer độc lập để an toàn với Web Worker transfer.
 */
function decodeDataUri(url: string): ArrayBuffer | null {
  const cached = DATA_URI_CACHE.get(url);
  if (cached) return cached.slice().buffer;

  const idx = url.indexOf(";base64,");
  if (idx < 0) return null;
  const bytes = decodeBase64Bytes(UTF8.encode(url.slice(idx + 8)));
  const valid = validateMedia(bytes);

  if (DATA_URI_CACHE.size >= DATA_URI_CACHE_LIMIT) {
    const oldest = DATA_URI_CACHE.keys().next().value;
    if (oldest !== undefined) DATA_URI_CACHE.delete(oldest);
  }
  DATA_URI_CACHE.set(url, new Uint8Array(valid));
  return valid.slice(0);
}

/** Fragment Loader tối ưu tốc độ: sync fast-path + cached data URI + tự phục hồi cf_clearance + chống race khi tua nhanh. */
export class ImageFragmentLoader extends Hls.DefaultConfig.loader {
  private loadSeq = 0;

  override abort() {
    this.loadSeq++;
    super.abort();
  }

  override destroy() {
    this.loadSeq++;
    super.destroy();
  }

  override load(
    context: LoaderContext,
    config: LoaderConfiguration,
    callbacks: LoaderCallbacks<LoaderContext>,
  ) {
    const reqId = ++this.loadSeq;

    // Tránh XHR overhead & lỗi CSP khi tải #EXT-X-MAP data: URI
    if (context.url.startsWith("data:")) {
      const now = performance.now();
      try {
        const data = decodeDataUri(context.url);
        if (data) {
          this.stats.aborted = false;
          this.stats.loading = { start: now, first: now, end: now };
          this.stats.loaded = data.byteLength;
          this.stats.total = data.byteLength;
          queueMicrotask(() => {
            if (reqId !== this.loadSeq) return;
            callbacks.onSuccess(
              { url: context.url, data },
              this.stats,
              context,
              null,
            );
          });
          return;
        }
      } catch (err) {
        queueMicrotask(() => {
          if (reqId !== this.loadSeq) return;
          callbacks.onError(
            {
              code: 0,
              text: err instanceof Error ? err.message : "Invalid data URI",
            },
            context,
            null,
            this.stats,
          );
        });
        return;
      }
    }

    const origOnSuccess = callbacks.onSuccess;
    const origOnError = callbacks.onError;
    const origOnProgress = callbacks.onProgress;
    const isProtectedPhoto = context.url.startsWith(PHOTOS_ORIGIN);
    let retriedAuth = false;

    const executeLoad = () => {
      if (reqId !== this.loadSeq) return;

      super.load(context, config, {
        ...callbacks,
        // Không forward raw bytes khi chưa unpack để tránh hls.js parse sớm dữ liệu bị bọc
        onProgress: origOnProgress
          ? (stats, ctx, _data, networkDetails) => {
              if (reqId !== this.loadSeq) return;
              origOnProgress(stats, ctx, undefined as never, networkDetails);
            }
          : undefined,
        onError: (response, ctx, networkDetails, stats) => {
          if (reqId !== this.loadSeq) return;
          const ensure = getEnsureClearance();

          // Tự giải lại Turnstile ngay nếu cookie bị xóa / hết hạn / đổi IP
          if (
            isProtectedPhoto &&
            !retriedAuth &&
            ensure &&
            (response.code === 403 || response.code === 0)
          ) {
            retriedAuth = true;
            ensure(true).then(executeLoad, () => {
              if (reqId !== this.loadSeq) return;
              origOnError(response, ctx, networkDetails, stats);
            });
            return;
          }

          origOnError(response, ctx, networkDetails, stats);
        },
        onSuccess: (response, stats, ctx, networkDetails) => {
          if (reqId !== this.loadSeq) return;
          const data = response.data;
          if (!(data instanceof ArrayBuffer)) {
            origOnSuccess(response, stats, ctx, networkDetails);
            return;
          }

          const finish = (unpacked: ArrayBuffer) => {
            if (reqId !== this.loadSeq) return;
            response.data = unpacked;
            origOnSuccess(response, stats, ctx, networkDetails);
          };

          const fail = (err: unknown) => {
            if (reqId !== this.loadSeq) return;
            origOnError(
              {
                code: 0,
                text: err instanceof Error ? err.message : "Unpack failed",
              },
              ctx,
              networkDetails,
              stats,
            );
          };

          try {
            const result = unpackSegmentFast(data);
            if (result instanceof Promise) {
              result.then(finish, fail);
            } else {
              finish(result);
            }
          } catch (err) {
            fail(err);
          }
        },
      });
    };

    const ensure = isProtectedPhoto ? getEnsureClearance() : undefined;
    if (ensure) {
      // Nếu đã có cf_clearance còn hạn -> resolve ngay lập tức (0ms), không chờ Turnstile
      ensure().then(executeLoad, (err) => {
        if (reqId !== this.loadSeq) return;
        origOnError(
          {
            code: 403,
            text: err instanceof Error ? err.message : "Turnstile failed",
          },
          context,
          null,
          this.stats,
        );
      });
    } else {
      executeLoad();
    }
  }
}

export const PackedFragmentLoader = ImageFragmentLoader;

/**
 * Khởi tạo HLS player tối ưu khởi động nhanh (TTFF thấp), tua mượt với --seg/--kf và tự phục hồi lỗi.
 */
export function attachImageHlsPlayer(
  video: HTMLVideoElement,
  srcUrl: string,
  extraConfig?: Partial<HlsConfig>,
): Hls {
  video.disableRemotePlayback = true;
  video.playsInline = true;

  if (!Hls.isSupported()) {
    throw new Error("Trình duyệt không hỗ trợ MSE/ManagedMediaSource.");
  }

  const customXhrSetup = extraConfig?.xhrSetup;

  const hls = new Hls({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    fLoader: ImageFragmentLoader as any,
    preferManagedMediaSource: true,
    enableWorker: true,
    progressive: false,
    lowLatencyMode: false,
    startLevel: -1,
    capLevelToPlayerSize: true,
    startFragPrefetch: true,
    maxBufferLength: 16,
    maxMaxBufferLength: 32,
    backBufferLength: 30,
    maxBufferHole: 0.3,
    maxFragLookUpTolerance: 0.2,
    highBufferWatchdogPeriod: 1,
    nudgeOffset: 0.1,
    nudgeMaxRetry: 5,
    fragLoadingMaxRetry: 4,
    fragLoadingRetryDelay: 300,
    ...extraConfig,
    xhrSetup(xhr, url, context) {
      if (url.startsWith(PHOTOS_ORIGIN)) {
        xhr.withCredentials = true;
      }
      if (customXhrSetup) {
        return customXhrSetup(xhr, url, context);
      }
    },
  });

  let mediaRecoveryAt = 0;
  let networkRetries = 0;

  hls.on(Hls.Events.MANIFEST_PARSED, () => {
    networkRetries = 0;
  });

  hls.on(Hls.Events.ERROR, (_event, data) => {
    if (!data.fatal) return;

    if (data.type === Hls.ErrorTypes.NETWORK_ERROR && networkRetries < 3) {
      networkRetries++;
      const status = data.response?.code;
      const ensure = getEnsureClearance();

      if ((status === 403 || status === 0) && ensure) {
        ensure(true)
          .then(() => hls.startLoad())
          .catch((err) => console.error("[Turnstile refresh]", err));
        return;
      }

      hls.startLoad();
      return;
    }

    if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
      const now = performance.now();
      if (now - mediaRecoveryAt > 3000) {
        mediaRecoveryAt = now;
        hls.recoverMediaError();
        return;
      }
    }

    console.error("[HLS fatal]", {
      type: data.type,
      details: data.details,
      url: data.frag?.url ?? data.context?.url,
      error: data.error?.message,
    });
  });

  hls.loadSource(srcUrl);
  hls.attachMedia(video);
  return hls;
}

export const attachPackedHlsPlayer = attachImageHlsPlayer;