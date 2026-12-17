/**
 * Sendera — fotos épicas de portada para las rutas del repertorio.
 *
 * Cada foto es real, tomada desde el lugar de la ruta o mirando a él,
 * y viene de Wikimedia Commons con licencia libre. Se sirve la
 * miniatura estable de upload.wikimedia.org (1280 px), así la portada
 * no depende del disco efímero de Render.
 *
 * Llegada a producción: ensureRouteCovers() se ejecuta al arrancar
 * (con SEED_ON_BOOT=true, tras ensureExtraRoutes) y asigna la foto a
 * las rutas del repertorio que aún no tengan portada. Idempotente:
 * nunca pisa una foto subida por un usuario (solo rellena null) y el
 * crédito del autor se añade una sola vez al final de la guía es/ca.
 */
import { prisma } from './prisma';

export interface RouteCover {
  title: string;
  url: string;
  author: string;
  license: string;
  source: string;
}

export const ROUTE_COVERS: RouteCover[] = [
  {
    title: 'Barcelona: Montjuïc 360º (PR-C 229)',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f1/Barcelona_-_Montju%C3%AFc_-_Castell_de_Montju%C3%AFc_1799_-_Carretera_de_Montju%C3%AFc_-_View_South_on_Port_of_Barcelona_%26_Mediterranean_Sea_-_Agave_Americana.jpg/1280px-Barcelona_-_Montju%C3%AFc_-_Castell_de_Montju%C3%AFc_1799_-_Carretera_de_Montju%C3%AFc_-_View_South_on_Port_of_Barcelona_%26_Mediterranean_Sea_-_Agave_Americana.jpg',
    author: 'Txllxt TxllxT',
    license: 'CC BY-SA 4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Barcelona_-_Montju%C3%AFc_-_Castell_de_Montju%C3%AFc_1799_-_Carretera_de_Montju%C3%AFc_-_View_South_on_Port_of_Barcelona_%26_Mediterranean_Sea_-_Agave_Americana.jpg',
  },
  {
    title: 'Collserola: Carretera de les Aigües (Plaça Mireia – Funicular)',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/0e/Carretera_de_les_Aig%C3%BCes_P1470900.jpg/1280px-Carretera_de_les_Aig%C3%BCes_P1470900.jpg',
    author: 'pere prlpz',
    license: 'CC BY-SA 3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Carretera_de_les_Aig%C3%BCes_P1470900.jpg',
  },
  {
    title: 'Collserola: Sant Pere Màrtir desde la Plaça Mireia',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/ed/Muntanya_de_Sant_Pere_M%C3%A0rtir_-_Serra_de_Collserola.jpg/1280px-Muntanya_de_Sant_Pere_M%C3%A0rtir_-_Serra_de_Collserola.jpg',
    author: 'Till F. Teenck',
    license: 'CC BY-SA 3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Muntanya_de_Sant_Pere_M%C3%A0rtir_-_Serra_de_Collserola.jpg',
  },
  {
    title: 'Collserola: Pantà de Vallvidrera desde el Baixador',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/47/Pant%C3%A0_de_Vallvidrera.jpg/1280px-Pant%C3%A0_de_Vallvidrera.jpg',
    author: 'Allona Riera',
    license: 'CC BY-SA 3.0 es',
    source: 'https://commons.wikimedia.org/wiki/File:Pant%C3%A0_de_Vallvidrera.jpg',
  },
  {
    title: 'Collserola: Cerdanyola – Can Coll – Pantà de Can Coll',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3b/Can_Coll_des_del_pont_del_portell_de_Valldaura_P1240289.JPG/1280px-Can_Coll_des_del_pont_del_portell_de_Valldaura_P1240289.JPG',
    author: 'Pere López',
    license: 'CC BY-SA 3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Can_Coll_des_del_pont_del_portell_de_Valldaura_P1240289.JPG',
  },
  {
    title: 'Collserola: Baixador de Vallvidrera – Tibidabo – Carretera de les Aigües',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/86/Tibidabo_temple_-_panoramio.jpg/1280px-Tibidabo_temple_-_panoramio.jpg',
    author: 'yano@mama.akari.ne.j…',
    license: 'CC BY-SA 3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Tibidabo_temple_-_panoramio.jpg',
  },
  {
    title: 'Collserola: Tibidabo - Vallvidrera',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/27/066_Barcelona_i_l%27Observatori_Fabra_des_del_cam%C3%AD_de_Vallvidrera_al_Tibidabo.jpg/1280px-066_Barcelona_i_l%27Observatori_Fabra_des_del_cam%C3%AD_de_Vallvidrera_al_Tibidabo.jpg',
    author: 'Enric',
    license: 'CC BY-SA 4.0',
    source: 'https://commons.wikimedia.org/wiki/File:066_Barcelona_i_l%27Observatori_Fabra_des_del_cam%C3%AD_de_Vallvidrera_al_Tibidabo.jpg',
  },
  {
    title: 'Montserrat: Creu de Sant Miquel desde el monasterio',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fd/Montserrat_Creu_de_Sant_Miquel.jpg/1280px-Montserrat_Creu_de_Sant_Miquel.jpg',
    author: 'Felipoween',
    license: 'CC BY-SA 3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Montserrat_Creu_de_Sant_Miquel.jpg',
  },
  {
    title: 'Montserrat: Camí dels Degotalls',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c0/Cam%C3%AD_dels_Degotalls_-_panoramio.jpg/1280px-Cam%C3%AD_dels_Degotalls_-_panoramio.jpg',
    author: 'Jorge Franganillo',
    license: 'CC BY 3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Cam%C3%AD_dels_Degotalls_-_panoramio.jpg',
  },
  {
    title: 'Montserrat: Funicular de Sant Joan – Sant Jeroni – Monestir',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4d/Montserrat_Mountains%2C_Catalonia%2C_Spain_-_Jan_2007_edit.jpg/1280px-Montserrat_Mountains%2C_Catalonia%2C_Spain_-_Jan_2007_edit.jpg',
    author: 'Diliff',
    license: 'CC BY 2.5',
    source: 'https://commons.wikimedia.org/wiki/File:Montserrat_Mountains,_Catalonia,_Spain_-_Jan_2007_edit.jpg',
  },
  {
    title: 'Montserrat: Sant Jeroni des de Monistrol',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/Sant_Jeroni_-_P1050612.jpg/1280px-Sant_Jeroni_-_P1050612.jpg',
    author: 'Pere López Brosa',
    license: 'CC BY-SA 4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Sant_Jeroni_-_P1050612.jpg',
  },
  {
    title: 'Sant Llorenç del Munt: La Mola por el Camí dels Monjos',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e7/Monestir_de_Sant_Lloren%C3%A7_del_Munt_%28Matadepera%29_-_8.jpg/1280px-Monestir_de_Sant_Lloren%C3%A7_del_Munt_%28Matadepera%29_-_8.jpg',
    author: 'SBA73',
    license: 'CC BY-SA 2.0',
    source: 'https://commons.wikimedia.org/wiki/File:Monestir_de_Sant_Lloren%C3%A7_del_Munt_(Matadepera)_-_8.jpg',
  },
  {
    title: 'Sant Llorenç del Munt: Montcau y Cova Simanya desde Coll d’Estenalles',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/26/ElMontcau01.jpg/1280px-ElMontcau01.jpg',
    author: 'Jean Paul Alandry',
    license: 'CC BY-SA 4.0',
    source: 'https://commons.wikimedia.org/wiki/File:ElMontcau01.jpg',
  },
  {
    title: 'Garraf: Camí de Ronda Sitges – Vilanova i la Geltrú (GR-92)',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2e/Al_voltant_de_la_punta_de_les_Coves_-_P1040865.jpg/1280px-Al_voltant_de_la_punta_de_les_Coves_-_P1040865.jpg',
    author: 'Pere López Brosa',
    license: 'CC BY-SA 4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Al_voltant_de_la_punta_de_les_Coves_-_P1040865.jpg',
  },
  {
    title: 'Garraf: Castelldefels – La Morella – Garraf (SL-C 99 y GR-92)',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/19/Cim_de_la_Morella.JPG/1280px-Cim_de_la_Morella.JPG',
    author: 'Nani52',
    license: 'Dominio público',
    source: 'https://commons.wikimedia.org/wiki/File:Cim_de_la_Morella.JPG',
  },
  {
    title: 'Garraf: Garraf – Vallcarca – Sitges',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/be/Platja_del_Garraf_amb_la_falconera_al_Fons_123.jpg/1280px-Platja_del_Garraf_amb_la_falconera_al_Fons_123.jpg',
    author: 'Toni Pérez Padilla',
    license: 'CC BY-SA 4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Platja_del_Garraf_amb_la_falconera_al_Fons_123.jpg',
  },
  {
    title: 'Montseny: Matagalls desde Collformic (GR 5.2)',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/70/Matagalls_P1230678.JPG/1280px-Matagalls_P1230678.JPG',
    author: 'Pere López',
    license: 'CC BY-SA 3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Matagalls_P1230678.JPG',
  },
  {
    title: "Montseny: Turó de l'Home des de Fontmartina",
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3d/Tur%C3%B3_de_l%27Home-Montseny_%283%29.jpg/1280px-Tur%C3%B3_de_l%27Home-Montseny_%283%29.jpg',
    author: 'Alberto-g-rovi',
    license: 'CC BY 3.0',
    source: 'https://commons.wikimedia.org/wiki/File:Tur%C3%B3_de_l%27Home-Montseny_(3).jpg',
  },
  {
    title: 'Serralada de Marina: Turó de les Maleses desde Can Ruti',
    url: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a8/Plana_del_Bes%C3%B2s_des_de_les_Maleses_20240113.jpg/1280px-Plana_del_Bes%C3%B2s_des_de_les_Maleses_20240113.jpg',
    author: 'Oriol Sastre',
    license: 'CC BY-SA 4.0',
    source: 'https://commons.wikimedia.org/wiki/File:Plana_del_Bes%C3%B2s_des_de_les_Maleses_20240113.jpg',
  },
];

const CREDIT_MARK = 'Foto de portada:';
const CREDIT_MARK_CA = 'Foto de portada:';

function creditEs(cover: RouteCover): string {
  return `\n\n${CREDIT_MARK} ${cover.author}, ${cover.license}, vía Wikimedia Commons (${cover.source}).`;
}

function creditCa(cover: RouteCover): string {
  return `\n\n${CREDIT_MARK_CA} ${cover.author}, ${cover.license}, via Wikimedia Commons (${cover.source}).`;
}

/**
 * Asigna la foto de portada a las rutas del repertorio que no tengan
 * ninguna y añade el crédito a la guía una sola vez. Idempotente y
 * sin pisar fotos subidas por usuarios. Devuelve cuántas ha puesto.
 */
export async function ensureRouteCovers(): Promise<number> {
  let assigned = 0;
  for (const cover of ROUTE_COVERS) {
    const route = await prisma.route.findFirst({
      where: { title: cover.title },
      select: { id: true, coverImageUrl: true, guide: true, guideCa: true },
    });
    if (!route) continue;
    const data: { coverImageUrl?: string; guide?: string; guideCa?: string } = {};
    if (!route.coverImageUrl) {
      data.coverImageUrl = cover.url;
      assigned += 1;
    }
    if (route.guide && !route.guide.includes(CREDIT_MARK)) {
      data.guide = route.guide + creditEs(cover);
    }
    if (route.guideCa && !route.guideCa.includes(CREDIT_MARK_CA)) {
      data.guideCa = route.guideCa + creditCa(cover);
    }
    if (Object.keys(data).length > 0) {
      await prisma.route.update({ where: { id: route.id }, data });
    }
  }
  if (assigned > 0) {
    console.log(`Portadas de rutas: asignadas ${assigned} fotos épicas de Wikimedia Commons.`);
  }
  return assigned;
}
