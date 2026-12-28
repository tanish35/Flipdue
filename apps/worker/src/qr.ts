// The QR encoder bundled with qrcode-terminal (Kazuhiko Arase's, MIT).
// @ts-expect-error no types
import QRCode from "qrcode-terminal/vendor/QRCode/index.js";
// @ts-expect-error no types
import QRErrorCorrectLevel from "qrcode-terminal/vendor/QRCode/QRErrorCorrectLevel.js";

const SCALE = 8;
const MARGIN = 4; // quiet zone, in modules

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let i = 0; i < 8; i += 1) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  out.set([...type].map((c) => c.charCodeAt(0)), 4);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

/** A black and white QR code as PNG: mail apps don't show SVG or data: images. */
export async function qrPng(text: string): Promise<Uint8Array> {
  const qr = new QRCode(-1, QRErrorCorrectLevel.M);
  qr.addData(text);
  qr.make();
  const count: number = qr.getModuleCount();
  const size = (count + MARGIN * 2) * SCALE;

  // 8-bit greyscale, each row prefixed with filter type 0.
  const raw = new Uint8Array((size + 1) * size);
  for (let y = 0; y < size; y += 1) {
    const row = Math.floor(y / SCALE) - MARGIN;
    for (let x = 0; x < size; x += 1) {
      const col = Math.floor(x / SCALE) - MARGIN;
      const dark = row >= 0 && row < count && col >= 0 && col < count && qr.modules[row][col];
      raw[y * (size + 1) + 1 + x] = dark ? 0 : 255;
    }
  }
  const stream = new Response(raw).body!.pipeThrough(new CompressionStream("deflate"));
  const data = new Uint8Array(await new Response(stream).arrayBuffer());

  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, size);
  view.setUint32(4, size);
  header[8] = 8; // bit depth

  const parts = [
    new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", data),
    chunk("IEND", new Uint8Array()),
  ];
  const png = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    png.set(part, offset);
    offset += part.length;
  }
  return png;
}
