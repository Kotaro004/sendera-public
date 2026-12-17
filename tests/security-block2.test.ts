// Sendera — tests del bloque 2 de la ITV de seguridad.
// Sin BD (Prisma mockeado): fuga de email en promociones, fotos de
// quedada con inscripción confirmada, strip EXIF/GPS, escape del
// popup Leaflet, detalle público de quedada, JSON malformado,
// parámetros de búsqueda/paginación con zod y enumeración de
// correos al registrarse. La parte HTTP con BD real está en
// tests/integration.test.ts («ITV bloque 2»).
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../src/lib/prisma', () => ({
  prisma: {
    user: { findUnique: vi.fn(), create: vi.fn() },
    meetup: { findUnique: vi.fn() },
    registration: { findUnique: vi.fn() },
    meetupPhoto: { count: vi.fn(), create: vi.fn() },
    notification: { create: vi.fn() },
  },
}));

import { prisma } from '../src/lib/prisma';
import { stripImageMetadata } from '../src/lib/imageMetadata';
import {
  adminUsersQuerySchema, meetupSearchQuerySchema, parsePagination,
  parseQuery, routeSearchQuerySchema,
} from '../src/lib/pagination';
import { errorHandler } from '../src/middlewares/errorHandler';
import { publicPromoted } from '../src/modules/registrations/registrations.service';
import { getMeetupById } from '../src/modules/meetups/meetups.service';
import { addMeetupPhoto } from '../src/modules/meetupPhotos/meetupPhotos.service';
import { register } from '../src/modules/auth/auth.service';
import { escapeHtml } from '../web/src/escapeHtml';

const mock = (fn: unknown) => fn as ReturnType<typeof vi.fn>;

beforeEach(() => vi.clearAllMocks());

// ------------------------------------------------------------ fixtures
function jpegSegment(marker: number, payload: Buffer): Buffer {
  const header = Buffer.alloc(4);
  header[0] = 0xff;
  header[1] = marker;
  header.writeUInt16BE(payload.length + 2, 2);
  return Buffer.concat([header, payload]);
}

/** JPEG sintético con EXIF (GPS), XMP y comentario, y cola tras EOI. */
function jpegWithExif(): Buffer {
  const jfif = Buffer.concat([
    Buffer.from('JFIF\0', 'ascii'),
    Buffer.from([1, 1, 0, 0, 1, 0, 1, 0, 0]),
  ]);
  const exif = Buffer.concat([
    Buffer.from('Exif\0\0', 'ascii'),
    Buffer.from('II*\0', 'ascii'),
    Buffer.from('GPSLatitude 41.3874 GPSLongitude 2.1686', 'ascii'),
  ]);
  const xmp = Buffer.from('http://ns.adobe.com/xap/1.0/\0<x:xmpmeta>secreto</x:xmpmeta>', 'ascii');
  const sos = jpegSegment(0xda, Buffer.from([1, 1, 0, 0, 63, 0]));
  // Datos de escaneo con FF escapado (FF00) y reinicio (FFD0).
  const scan = Buffer.from([0x11, 0xff, 0x00, 0x22, 0xff, 0xd0, 0x33]);
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    jpegSegment(0xe0, jfif),
    jpegSegment(0xe1, exif),
    jpegSegment(0xe1, xmp),
    jpegSegment(0xfe, Buffer.from('comentario secreto', 'ascii')),
    jpegSegment(0xc0, Buffer.from([8, 0, 1, 0, 1, 1, 1, 0x11, 0])),
    sos,
    scan,
    Buffer.from([0xff, 0xd9]),
    Buffer.from('cola-tras-eoi', 'ascii'),
  ]);
}

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c;
  }
  return table;
})();

function pngChunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  let c = 0xffffffff;
  for (const byte of body) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE((c ^ 0xffffffff) >>> 0, 0);
  return Buffer.concat([length, body, crc]);
}

/** PNG 1×1 válido con chunks de texto/EXIF/XMP insertados. */
function pngWithMetadata(): { clean: Buffer; dirty: Buffer } {
  const clean = Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c6360000000020001e221bc330000000049454e44ae426082',
    'hex',
  );
  const afterIhdr = 8 + 25; // firma + chunk IHDR completo
  const dirty = Buffer.concat([
    clean.subarray(0, afterIhdr),
    pngChunk('tEXt', Buffer.from('Comment\0GPS 41.3874,2.1686', 'ascii')),
    pngChunk('eXIf', Buffer.from('II*\0GPSLatitude', 'ascii')),
    pngChunk('iTXt', Buffer.from('XML:com.adobe.xmp\0\0\0\0\0<x:xmpmeta/>', 'ascii')),
    pngChunk('zTXt', Buffer.from('Description\0\0secreto', 'ascii')),
    clean.subarray(afterIhdr),
    Buffer.from('cola-tras-iend', 'ascii'),
  ]);
  return { clean, dirty };
}

function webpChunk(fourCc: string, payload: Buffer): Buffer {
  const header = Buffer.alloc(8);
  header.write(fourCc, 0, 'ascii');
  header.writeUInt32LE(payload.length, 4);
  return payload.length % 2
    ? Buffer.concat([header, payload, Buffer.from([0])])
    : Buffer.concat([header, payload]);
}

function webpFile(chunks: Buffer[]): Buffer {
  const body = Buffer.concat([Buffer.from('WEBP', 'ascii'), ...chunks]);
  const header = Buffer.alloc(8);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(body.length, 4);
  return Buffer.concat([header, body]);
}

// --------------------------------------------------------------- tests
describe('seguridad bloque 2 — strip de metadatos de imagen', () => {
  it('JPEG: fuera EXIF/GPS, XMP, comentario y cola tras EOI; queda la imagen', () => {
    const clean = stripImageMetadata(jpegWithExif(), 'jpeg');
    const text = clean.toString('latin1');
    expect(text).not.toContain('Exif');
    expect(text).not.toContain('GPSLatitude');
    expect(text).not.toContain('xmpmeta');
    expect(text).not.toContain('comentario secreto');
    expect(text).not.toContain('cola-tras-eoi');
    expect(text).toContain('JFIF');
    expect(clean[0]).toBe(0xff);
    expect(clean[1]).toBe(0xd8);
    expect(clean.subarray(clean.length - 2)).toEqual(Buffer.from([0xff, 0xd9]));
    // Datos de escaneo intactos (FF escapado y reinicio incluidos).
    expect(clean.includes(Buffer.from([0x11, 0xff, 0x00, 0x22, 0xff, 0xd0, 0x33]))).toBe(true);
  });

  it('JPEG: estructura rota o sin escaneo se rechaza, no se guarda', () => {
    const truncated = Buffer.concat([
      Buffer.from([0xff, 0xd8]),
      Buffer.from([0xff, 0xe1, 0x00, 0x10, 0x45]), // APP1 declara 16 B y no están
    ]);
    expect(() => stripImageMetadata(truncated, 'jpeg'))
      .toThrow(expect.objectContaining({ status: 400, code: 'INVALID_FILE' }));
    const noScan = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff, 0xd9]),
    ]);
    expect(() => stripImageMetadata(noScan, 'jpeg'))
      .toThrow(expect.objectContaining({ status: 400 }));
  });

  it('PNG: fuera tEXt/eXIf/iTXt/zTXt y cola; el resto queda idéntico', () => {
    const { clean, dirty } = pngWithMetadata();
    expect(stripImageMetadata(dirty, 'png')).toEqual(clean);
  });

  it('PNG: chunk truncado se rechaza', () => {
    const { dirty } = pngWithMetadata();
    expect(() => stripImageMetadata(dirty.subarray(0, dirty.length - 30), 'png'))
      .toThrow(expect.objectContaining({ status: 400 }));
  });

  it('WebP: fuera EXIF/XMP/ICCP y bits VP8X apagados', () => {
    const vp8x = Buffer.from([0x20 | 0x08 | 0x04, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const dirty = webpFile([
      webpChunk('VP8X', vp8x),
      webpChunk('ICCP', Buffer.from('perfil-secreto', 'ascii')),
      webpChunk('VP8L', Buffer.from([0x2f, 0, 0, 0, 0])),
      webpChunk('EXIF', Buffer.from('GPSLatitude 41.3874', 'ascii')),
      webpChunk('XMP ', Buffer.from('<x:xmpmeta>secreto</x:xmpmeta>', 'ascii')),
    ]);
    const clean = stripImageMetadata(dirty, 'webp');
    const text = clean.toString('latin1');
    expect(text).not.toContain('GPSLatitude');
    expect(text).not.toContain('xmpmeta');
    expect(text).not.toContain('perfil-secreto');
    expect(text).toContain('VP8L');
    // Cabecera VP8X sin bits de ICC/EXIF/XMP y tamaño RIFF coherente.
    expect(clean[20] & (0x20 | 0x08 | 0x04)).toBe(0);
    expect(clean.readUInt32LE(4)).toBe(clean.length - 8);
  });

  it('WebP animado: fuera el EXIF escondido dentro de un frame ANMF', () => {
    const frameHeader = Buffer.alloc(16);
    const anmf = Buffer.concat([
      frameHeader,
      webpChunk('EXIF', Buffer.from('GPS-secreto', 'ascii')),
      webpChunk('VP8 ', Buffer.from([0x10, 0x20, 0x30])),
    ]);
    const dirty = webpFile([
      webpChunk('VP8X', Buffer.from([0x02, 0, 0, 0, 0, 0, 0, 0, 0, 0])),
      webpChunk('ANIM', Buffer.alloc(6)),
      webpChunk('ANMF', anmf),
    ]);
    const clean = stripImageMetadata(dirty, 'webp');
    expect(clean.toString('latin1')).not.toContain('GPS-secreto');
    expect(clean.toString('latin1')).toContain('ANMF');
    expect(clean.readUInt32LE(4)).toBe(clean.length - 8);
  });
});

describe('seguridad bloque 2 — promociones sin email ni nombre', () => {
  it('publicPromoted solo deja id, userId y status', () => {
    const promoted = publicPromoted([
      { id: 'r1', userId: 'u1', status: 'CONFIRMADA', email: 'aina@test.local' },
    ]);
    expect(promoted).toEqual([{ id: 'r1', userId: 'u1', status: 'CONFIRMADA' }]);
    expect(JSON.stringify(promoted)).not.toContain('aina@test.local');
  });
});

describe('seguridad bloque 2 — detalle público de quedada', () => {
  const user = (id: string, name: string) => ({
    id, name, username: name.toLowerCase(), avatarUrl: null, role: 'PARTICIPANT',
  });
  const meetup = {
    id: 'm1',
    organizerId: 'org1',
    registrations: [
      { id: 'r1', userId: 'u-conf', status: 'CONFIRMADA', attendanceConfirmed: true, createdAt: new Date(), user: user('u-conf', 'Aina') },
      { id: 'r2', userId: 'u-wait', status: 'LISTA_ESPERA', attendanceConfirmed: false, createdAt: new Date(), user: user('u-wait', 'Bruno') },
      { id: 'r3', userId: 'u-canc', status: 'CANCELADA', attendanceConfirmed: false, createdAt: new Date(), user: user('u-canc', 'Carla') },
    ],
  };

  it('anónimo: solo confirmados y conteos, sin espera ni canceladas', async () => {
    mock(prisma.meetup.findUnique).mockResolvedValue(meetup);
    const detail = await getMeetupById('m1', null);
    expect(detail?.registrations.map((r) => r.userId)).toEqual(['u-conf']);
    expect(detail?.attendees.map((a) => a.userId)).toEqual(['u-conf']);
    expect(detail?.registrationCounts).toEqual({ confirmed: 1, waitlist: 1 });
    const json = JSON.stringify(detail);
    expect(json).not.toContain('Bruno');
    expect(json).not.toContain('Carla');
    expect(json).not.toContain('@');
  });

  it('la propia persona en espera ve su inscripción, no las ajenas', async () => {
    mock(prisma.meetup.findUnique).mockResolvedValue(meetup);
    const detail = await getMeetupById('m1', { id: 'u-wait', role: 'PARTICIPANT' });
    expect(detail?.registrations.map((r) => r.userId)).toEqual(['u-conf', 'u-wait']);
    expect(JSON.stringify(detail)).not.toContain('Carla');
  });

  it('organizador y admin ven todas las inscripciones', async () => {
    mock(prisma.meetup.findUnique).mockResolvedValue(meetup);
    const asOrganizer = await getMeetupById('m1', { id: 'org1', role: 'ORGANIZER' });
    expect(asOrganizer?.registrations).toHaveLength(3);
    const asAdmin = await getMeetupById('m1', { id: 'otro', role: 'ADMIN' });
    expect(asAdmin?.registrations).toHaveLength(3);
  });
});

describe('seguridad bloque 2 — fotos de quedada solo con plaza confirmada', () => {
  const meetup = { id: 'm1', organizerId: 'org1', route: { title: 'Collserola' } };
  const participant = { id: 'u1', role: 'PARTICIPANT' };

  beforeEach(() => {
    mock(prisma.meetup.findUnique).mockResolvedValue(meetup);
    mock(prisma.meetupPhoto.count).mockResolvedValue(0);
    mock(prisma.meetupPhoto.create).mockResolvedValue({
      id: 'p1', user: { username: 'aina', name: 'Aina' },
    });
    mock(prisma.notification.create).mockResolvedValue({});
  });

  it.each([
    ['sin inscripción', null],
    ['en lista de espera', { status: 'LISTA_ESPERA' }],
    ['cancelada', { status: 'CANCELADA' }],
  ])('%s: 403 y no se crea la foto', async (_label, registration) => {
    mock(prisma.registration.findUnique).mockResolvedValue(registration);
    await expect(addMeetupPhoto('m1', participant, '/uploads/x.jpg'))
      .rejects.toMatchObject({ status: 403 });
    expect(prisma.meetupPhoto.create).not.toHaveBeenCalled();
  });

  it('con inscripción CONFIRMADA: se crea', async () => {
    mock(prisma.registration.findUnique).mockResolvedValue({ status: 'CONFIRMADA' });
    await expect(addMeetupPhoto('m1', participant, '/uploads/x.jpg'))
      .resolves.toMatchObject({ id: 'p1' });
  });

  it('organizador y admin suben sin inscripción', async () => {
    await expect(addMeetupPhoto('m1', { id: 'org1', role: 'ORGANIZER' }, '/uploads/x.jpg'))
      .resolves.toMatchObject({ id: 'p1' });
    await expect(addMeetupPhoto('m1', { id: 'admin1', role: 'ADMIN' }, '/uploads/x.jpg'))
      .resolves.toMatchObject({ id: 'p1' });
    expect(prisma.registration.findUnique).not.toHaveBeenCalled();
  });
});

describe('seguridad bloque 2 — popup Leaflet escapado', () => {
  it('escapeHtml neutraliza HTML en el título de la ruta', () => {
    expect(escapeHtml('<img src=x onerror="alert(1)">'))
      .toBe('&lt;img src=x onerror=&quot;alert(1)&quot;&gt;');
    expect(escapeHtml("Ruta d'en Pere & <b>fills</b>"))
      .toBe('Ruta d&#39;en Pere &amp; &lt;b&gt;fills&lt;/b&gt;');
    expect(escapeHtml('Collserola: Tibidabo')).toBe('Collserola: Tibidabo');
  });
});

describe('seguridad bloque 2 — JSON malformado y query inválida', () => {
  function fakeRes() {
    const res = {
      statusCode: 0,
      body: undefined as unknown,
      status(code: number) { this.statusCode = code; return this; },
      json(body: unknown) { this.body = body; return this; },
    };
    return res;
  }

  it('SyntaxError de body-parser: 400 INVALID_JSON, no 500', () => {
    const res = fakeRes();
    const err = Object.assign(new SyntaxError('Unexpected token'), {
      type: 'entity.parse.failed', status: 400,
    });
    errorHandler(err, {} as never, res as never, (() => undefined) as never);
    expect(res.statusCode).toBe(400);
    expect(res.body).toMatchObject({ error: { code: 'INVALID_JSON' } });
  });

  it('cuerpo demasiado grande: 413', () => {
    const res = fakeRes();
    errorHandler(
      Object.assign(new Error('too large'), { type: 'entity.too.large' }),
      {} as never, res as never, (() => undefined) as never,
    );
    expect(res.statusCode).toBe(413);
  });

  it('paginación válida y valores por defecto', () => {
    expect(parsePagination({})).toEqual({ page: 1, limit: 20, skip: 0 });
    expect(parsePagination({ page: '3', limit: '100' }))
      .toEqual({ page: 3, limit: 100, skip: 200 });
  });

  it.each([
    { page: 'abc' }, { page: '0' }, { page: '-1' }, { page: '1.5' },
    { page: '10001' }, { limit: '0' }, { limit: '101' }, { limit: 'x' },
    { page: ['1', '2'] }, { limit: { $gt: '0' } },
  ])('paginación inválida %o: 400', (query) => {
    expect(() => parsePagination(query as Record<string, unknown>))
      .toThrow(expect.objectContaining({ status: 400, code: 'VALIDATION_ERROR' }));
  });

  it('búsqueda inválida: 400 (q larga, enum, fecha, rango invertido)', () => {
    const bad: [ReturnType<typeof parseQuery> extends never ? never : unknown, Record<string, unknown>][] = [
      [routeSearchQuerySchema, { q: 'x'.repeat(101) }],
      [routeSearchQuerySchema, { difficulty: 'EXTREMA' }],
      [routeSearchQuerySchema, { q: ['a', 'b'] }],
      [meetupSearchQuerySchema, { status: 'NO_EXISTE' }],
      [meetupSearchQuerySchema, { dateFrom: 'ayer' }],
      [meetupSearchQuerySchema, { dateFrom: '2026-12-20', dateTo: '2026-12-01' }],
      [adminUsersQuerySchema, { role: 'SUPERADMIN' }],
    ];
    for (const [schema, query] of bad) {
      expect(() => parseQuery(schema as never, query))
        .toThrow(expect.objectContaining({ status: 400 }));
    }
  });

  it('búsqueda válida: q recortada, vacío = ausente, fecha ISO ok', () => {
    expect(parseQuery(routeSearchQuerySchema, { q: '  collserola ', difficulty: '' }))
      .toMatchObject({ q: 'collserola', difficulty: undefined });
    expect(parseQuery(meetupSearchQuerySchema, { dateFrom: '2026-12-20T09:00:00.000Z' }))
      .toMatchObject({ dateFrom: '2026-12-20T09:00:00.000Z' });
  });
});

describe('seguridad bloque 2 — registro sin enumeración de correos', () => {
  it('email ya registrado: mensaje genérico, sin revelar que existe', async () => {
    mock(prisma.user.findUnique).mockResolvedValue({ id: 'u-existente' });
    await expect(register({
      name: 'Otra Persona', email: 'aina@test.local', password: 'Test12345!',
    })).rejects.toMatchObject({
      status: 409,
      code: 'REGISTRATION_FAILED',
      message: 'No se pudo crear la cuenta con esos datos. Si ya tienes cuenta, inicia sesión.',
    });
    expect(prisma.user.create).not.toHaveBeenCalled();
  });

  it('carrera al crear (P2002): mismo mensaje genérico, no 500', async () => {
    mock(prisma.user.findUnique).mockResolvedValue(null);
    mock(prisma.user.create).mockRejectedValue(Object.assign(new Error('unique'), { code: 'P2002' }));
    await expect(register({
      name: 'Otra Persona', email: 'nueva@test.local', password: 'Test12345!',
    })).rejects.toMatchObject({ status: 409, code: 'REGISTRATION_FAILED' });
  });
});
