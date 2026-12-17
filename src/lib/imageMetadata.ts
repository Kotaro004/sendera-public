// Sendera — limpieza de metadatos de imágenes subidas (ITV de
// seguridad, bloque 2): EXIF/GPS, XMP y comentarios de texto fuera
// antes de guardar el archivo en disco. Sin librerías: se parsea el
// contenedor (JPEG/PNG/WebP) y se reconstruye solo con los segmentos
// o chunks necesarios para mostrar la imagen (lista blanca). Lo que
// no se puede parsear con seguridad se rechaza (400), nunca se
// guarda tal cual: un archivo con la firma correcta pero estructura
// rota o con datos tras el final (posible polyglot) no entra.
//
// Se aplica en verifyUploadedImage (middlewares/upload.ts), que usan
// todas las subidas: fotos de quedada, avatar, portada y fotos de
// ruta. Las fotos por URL externa (Wikimedia) no pasan por aquí.
import { AppError } from './errors';

export type ImageType = 'jpeg' | 'png' | 'webp';

function invalid(): AppError {
  return new AppError(400, 'INVALID_FILE', 'El archivo no es una imagen jpeg, png o webp válida');
}

/** Devuelve una copia de la imagen sin metadatos (EXIF/GPS/XMP/texto). */
export function stripImageMetadata(input: Buffer, type: ImageType): Buffer {
  if (type === 'jpeg') return stripJpeg(input);
  if (type === 'png') return stripPng(input);
  return stripWebp(input);
}

// ---------------------------------------------------------------- JPEG
// Segmentos: FF <marcador> [<longitud 2B BE, incluye la longitud> datos].
// Fuera: APP1–APP15 (EXIF, XMP, ICC, Photoshop…) y COM (comentarios).
// APP0 solo se conserva si es la cabecera JFIF sin miniatura (la
// miniatura JFIF/JFXX podría llevar otra imagen con sus metadatos).
// Tras el SOS, los datos de escaneo se copian tal cual hasta el
// siguiente marcador real (FF00 es un FF escapado y FFD0–D7 son
// reinicios, no marcadores de segmento); así también se limpian los
// APPn que un JPEG progresivo llevara entre escaneos. Todo lo que
// haya tras el EOI se descarta.
function stripJpeg(input: Buffer): Buffer {
  if (input.length < 4 || input[0] !== 0xff || input[1] !== 0xd8) throw invalid();
  const out: Buffer[] = [input.subarray(0, 2)];
  let offset = 2;
  let sawScan = false;
  let sawEnd = false;

  while (offset < input.length) {
    // Un marcador puede venir precedido de bytes FF de relleno.
    if (input[offset] !== 0xff) throw invalid();
    let markerAt = offset;
    while (markerAt < input.length && input[markerAt] === 0xff) markerAt++;
    if (markerAt >= input.length) throw invalid();
    const marker = input[markerAt];
    offset = markerAt + 1;
    if (marker === 0x00 || marker === 0xd8) throw invalid(); // FF escapado / SOI anidado
    if (marker === 0xd9) { // EOI: fin; se descarta cualquier cola
      out.push(Buffer.from([0xff, 0xd9]));
      sawEnd = true;
      break;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      out.push(Buffer.from([0xff, marker])); // sin longitud
      continue;
    }
    if (offset + 2 > input.length) throw invalid();
    const length = input.readUInt16BE(offset);
    if (length < 2 || offset + length > input.length) throw invalid();
    const segment = input.subarray(offset - 2, offset + length);
    const payload = input.subarray(offset + 2, offset + length);
    offset += length;

    if (marker >= 0xe1 && marker <= 0xef) continue; // APP1–APP15: EXIF/XMP/ICC…
    if (marker === 0xfe) continue; // COM
    if (marker === 0xe0) {
      // APP0: solo JFIF pelado (14 B, miniatura 0×0).
      const isBareJfif = payload.length === 14
        && payload.subarray(0, 5).equals(Buffer.from('JFIF\0', 'ascii'))
        && payload[12] === 0 && payload[13] === 0;
      if (!isBareJfif) continue;
    }
    out.push(segment);

    if (marker === 0xda) { // SOS: datos de escaneo hasta el próximo marcador
      sawScan = true;
      const scanStart = offset;
      let i = offset;
      while (i < input.length) {
        if (input[i] !== 0xff) { i++; continue; }
        const next = input[i + 1];
        if (next === undefined) throw invalid();
        if (next === 0x00 || (next >= 0xd0 && next <= 0xd7)) { i += 2; continue; }
        if (next === 0xff) { i++; continue; } // relleno
        break; // marcador real: lo procesa el bucle exterior
      }
      if (i >= input.length) throw invalid(); // escaneo sin EOI
      out.push(input.subarray(scanStart, i));
      offset = i;
    }
  }
  if (!sawScan || !sawEnd) throw invalid();
  return Buffer.concat(out);
}

// ----------------------------------------------------------------- PNG
// Chunks: <longitud 4B BE> <tipo 4> <datos> <CRC32 4B>. Lista
// blanca: imagen y color básico (sin iCCP); fuera eXIf, tEXt, iTXt
// (XMP), zTXt, tIME y cualquier chunk desconocido. No se exige CRC
// correcto: hay codificadores que lo escriben mal en imágenes que
// los navegadores muestran sin problema, y el CRC no afecta a la
// seguridad del strip (mandan tipo y longitud, acotados al archivo).
const PNG_KEEP = new Set([
  'IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'gAMA', 'cHRM', 'sRGB',
  'sBIT', 'bKGD', 'pHYs', 'acTL', 'fcTL', 'fdAT',
]);

function stripPng(input: Buffer): Buffer {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (input.length < 8 || !input.subarray(0, 8).equals(signature)) throw invalid();
  const out: Buffer[] = [signature];
  let offset = 8;
  let sawHeader = false;
  let sawData = false;
  let sawEnd = false;

  while (offset < input.length) {
    if (offset + 8 > input.length) throw invalid();
    const length = input.readUInt32BE(offset);
    const type = input.subarray(offset + 4, offset + 8).toString('ascii');
    if (!/^[A-Za-z]{4}$/.test(type)) throw invalid();
    const chunkEnd = offset + 12 + length;
    if (chunkEnd > input.length) throw invalid();
    if (!sawHeader && type !== 'IHDR') throw invalid();
    if (type === 'IHDR') {
      if (sawHeader || length !== 13) throw invalid();
      sawHeader = true;
    }
    if (type === 'IDAT' || type === 'fdAT') sawData = true;
    if (PNG_KEEP.has(type)) out.push(input.subarray(offset, chunkEnd));
    offset = chunkEnd;
    if (type === 'IEND') { sawEnd = true; break; } // cola tras IEND: fuera
  }
  if (!sawHeader || !sawData || !sawEnd) throw invalid();
  return Buffer.concat(out);
}

// ---------------------------------------------------------------- WebP
// RIFF: 'RIFF' <tamaño 4B LE> 'WEBP' y chunks <FourCC> <tamaño LE>
// <datos> [relleno a par]. Lista blanca: VP8/VP8L/VP8X/ANIM/ANMF/
// ALPH; fuera EXIF, 'XMP ' e ICCP. En VP8X se apagan los bits de
// EXIF/XMP/ICC de la cabecera para que no anuncie lo que ya no está.
// Dentro de ANMF (frames animados) solo se conservan ALPH/VP8/VP8L.
const WEBP_KEEP = new Set(['VP8 ', 'VP8L', 'VP8X', 'ANIM', 'ANMF', 'ALPH']);

function webpChunk(fourCc: string, payload: Buffer): Buffer {
  const header = Buffer.alloc(8);
  header.write(fourCc, 0, 'ascii');
  header.writeUInt32LE(payload.length, 4);
  return payload.length % 2 === 1
    ? Buffer.concat([header, payload, Buffer.from([0])])
    : Buffer.concat([header, payload]);
}

function stripAnmf(payload: Buffer): Buffer {
  // Cabecera de frame de 16 B + subchunks (ALPH / VP8 / VP8L).
  if (payload.length < 16) throw invalid();
  const parts: Buffer[] = [payload.subarray(0, 16)];
  let offset = 16;
  let sawImage = false;
  while (offset < payload.length) {
    if (offset + 8 > payload.length) throw invalid();
    const fourCc = payload.subarray(offset, offset + 4).toString('ascii');
    const size = payload.readUInt32LE(offset + 4);
    const end = offset + 8 + size;
    if (end > payload.length) throw invalid();
    if (fourCc === 'ALPH' || fourCc === 'VP8 ' || fourCc === 'VP8L') {
      parts.push(webpChunk(fourCc, payload.subarray(offset + 8, end)));
      if (fourCc !== 'ALPH') sawImage = true;
    }
    offset = end + (size % 2);
  }
  if (!sawImage) throw invalid();
  return Buffer.concat(parts);
}

function stripWebp(input: Buffer): Buffer {
  if (input.length < 12
    || input.subarray(0, 4).toString('ascii') !== 'RIFF'
    || input.subarray(8, 12).toString('ascii') !== 'WEBP') throw invalid();
  // El tamaño RIFF manda: cualquier cola más allá se descarta.
  const riffEnd = 8 + input.readUInt32LE(4);
  if (riffEnd > input.length || riffEnd < 12) throw invalid();
  const out: Buffer[] = [];
  let offset = 12;
  let sawImage = false;

  while (offset < riffEnd) {
    if (offset + 8 > riffEnd) throw invalid();
    const fourCc = input.subarray(offset, offset + 4).toString('ascii');
    const size = input.readUInt32LE(offset + 4);
    const end = offset + 8 + size;
    if (end > riffEnd) throw invalid();
    let payload = input.subarray(offset + 8, end);
    if (WEBP_KEEP.has(fourCc)) {
      if (fourCc === 'VP8X') {
        if (payload.length !== 10) throw invalid();
        payload = Buffer.from(payload);
        payload[0] &= ~(0x20 | 0x08 | 0x04); // sin ICC, EXIF ni XMP
      }
      if (fourCc === 'ANMF') payload = stripAnmf(payload);
      if (fourCc === 'VP8 ' || fourCc === 'VP8L' || fourCc === 'ANMF') sawImage = true;
      out.push(webpChunk(fourCc, payload));
    }
    offset = end + (size % 2);
  }
  if (!sawImage) throw invalid();
  const body = Buffer.concat([Buffer.from('WEBP', 'ascii'), ...out]);
  const header = Buffer.alloc(8);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(body.length, 4);
  return Buffer.concat([header, body]);
}
