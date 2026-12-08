/**
 * Sendera — métricas de las 7 rutas del seed (v0.8.0): lo que se
 * mira antes de una quedada.
 *
 * De dónde sale cada dato (ver README, sección «Métricas»):
 * - Coche (driveKm/driveMinutes): distancia y tiempo por carretera
 *   desde Plaça de Catalunya, Barcelona (41.3864, 2.1700) hasta el
 *   punto de inicio, calculados con OSRM (router.project-osrm.org,
 *   gratis y sin clave) el 8 dic 2026.
 * - Tren (transitMinutes/transitNote): tiempos reales de FGC y
 *   Rodalies desde Barcelona hasta la estación más cercana, según
 *   la información pública de los operadores y planificadores
 *   (fgc.cat, rodalies.gencat.cat). Sin tren directo, transitMinutes
 *   queda vacío y la nota explica la alternativa.
 * - Gasolina (fuelCostEur): ida y vuelta en un coche, con 7 L/100 km
 *   y gasolina 95 a 1,46 €/L (media en España, MITECO, 8 dic 2026),
 *   redondeado a 0,50 €. Es orientativo, no un precio exacto.
 * - Comida (foodInfo): bares, restaurantes o tiendas cerca del
 *   inicio, o aviso de que no hay nada y hay que llevar comida y agua.
 * - Estado del sendero (trailStatus): si el sendero existe y se
 *   puede hacer. ABIERTO por defecto; la nota avisa de hielo/niebla
 *   en invierno en Montseny y Montserrat. No se inventa ningún cierre.
 * - Fotos (photos): 2 por ruta, de Wikimedia Commons (licencia
 *   libre, con autor y licencia en el pie). URLs comprobadas: todas
 *   devuelven image/jpeg. La galería admite además fotos subidas.
 *
 * Lo usa el seed (src/lib/seed.ts) para BDs nuevas y la migración
 * de datos 20261208171001 para rellenar las rutas que ya existen en
 * producción. Las claves son los títulos exactos del seed.
 */

export interface RoutePhotoData {
  imageUrl: string;
  caption: string;
  captionCa: string;
}

export interface RouteMetricsData {
  driveKm: number;
  driveMinutes: number;
  transitMinutes: number | null;
  transitNote: string;
  transitNoteCa: string;
  fuelCostEur: number;
  foodInfo: string;
  foodInfoCa: string;
  trailStatus: 'ABIERTO' | 'PRECAUCION' | 'CERRADO';
  trailStatusNote: string | null;
  trailStatusNoteCa: string | null;
  photos: RoutePhotoData[];
}

export const ROUTE_METRICS: Record<string, RouteMetricsData> = {
  'Collserola: Tibidabo - Vallvidrera': {
    driveKm: 10.9,
    driveMinutes: 23,
    transitMinutes: 45,
    transitNote:
      'FGC L7 desde Plaça de Catalunya hasta Avinguda Tibidabo + funicular Cuca de Llum hasta la cima, unos 45 min en total. Alternativa: S1/S2 hasta Peu del Funicular + funicular de Vallvidrera + bus 111.',
    transitNoteCa:
      "FGC L7 des de Plaça de Catalunya fins a Avinguda Tibidabo + funicular Cuca de Llum fins al cim, uns 45 min en total. Alternativa: S1/S2 fins a Peu del Funicular + funicular de Vallvidrera + bus 111.",
    fuelCostEur: 2.0,
    foodInfo:
      'En la Plaça del Tibidabo hay bares y restaurantes, y en Vallvidrera también hay bares y restaurantes.',
    foodInfoCa:
      'A la Plaça del Tibidabo hi ha bars i restaurants, i a Vallvidrera també hi ha bars i restaurants.',
    trailStatus: 'ABIERTO',
    trailStatusNote: null,
    trailStatusNoteCa: null,
    photos: [
      {
        imageUrl:
          'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8e/%28Barcelona%29_Torres_venecianes_-_El_Tibidabo_-_Temple_Expiatori_del_Sagrat_Cor.jpg/1280px-%28Barcelona%29_Torres_venecianes_-_El_Tibidabo_-_Temple_Expiatori_del_Sagrat_Cor.jpg',
        caption:
          'El Tibidabo y el Temple del Sagrat Cor. Foto: Wikimedia Commons (Archaeodontosaurus), CC BY-SA 4.0',
        captionCa:
          'El Tibidabo i el Temple del Sagrat Cor. Foto: Wikimedia Commons (Archaeodontosaurus), CC BY-SA 4.0',
      },
      {
        imageUrl:
          'https://thumb.wikimedia.org/wikipedia/commons/thumb/1/1b/Giradabo_ferris_wheel_from_atop_Talaia_del_Tibidabo%2C_Barcelona%2C_2023.jpg/1280px-Giradabo_ferris_wheel_from_atop_Talaia_del_Tibidabo%2C_Barcelona%2C_2023.jpg',
        caption:
          'La noria del Tibidabo y Barcelona al fondo. Foto: Wikimedia Commons (DimiTalen), CC0',
        captionCa:
          'La sínia del Tibidabo i Barcelona al fons. Foto: Wikimedia Commons (DimiTalen), CC0',
      },
    ],
  },
  'Montserrat: Sant Jeroni des de Monistrol': {
    driveKm: 51.8,
    driveMinutes: 46,
    transitMinutes: 65,
    transitNote:
      'FGC R5 desde Plaça d’Espanya hasta Monistrol de Montserrat, unos 65 min; trenes cada hora. El inicio de la ruta es la misma estación.',
    transitNoteCa:
      "FGC R5 des de Plaça d'Espanya fins a Monistrol de Montserrat, uns 65 min; trens cada hora. L'inici de la ruta és la mateixa estació.",
    fuelCostEur: 10.5,
    foodInfo:
      'En el monasterio hay restaurante y cafetería, pero entre Monistrol y el monasterio no hay servicios: lleva agua y algo de comer.',
    foodInfoCa:
      'Al monestir hi ha restaurant i cafeteria, però entre Monistrol i el monestir no hi ha serveis: porta aigua i alguna cosa per menjar.',
    trailStatus: 'ABIERTO',
    trailStatusNote:
      'En invierno puede haber hielo y niebla espesa en la cresta: consulta el parte antes de salir.',
    trailStatusNoteCa:
      "A l'hivern hi pot haver gel i boira espessa a la cresta: consulta el parte abans de sortir.",
    photos: [
      {
        imageUrl:
          'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/43/Ermita_de_Sant_Jeroni_%28Montserrat%29_01.jpg/1280px-Ermita_de_Sant_Jeroni_%28Montserrat%29_01.jpg',
        caption:
          'La ermita de Sant Jeroni, en la cima de Montserrat. Foto: Wikimedia Commons (Jordi_G), CC BY-SA 4.0',
        captionCa:
          "L'ermita de Sant Jeroni, al cim de Montserrat. Foto: Wikimedia Commons (Jordi_G), CC BY-SA 4.0",
      },
      {
        imageUrl:
          'https://thumb.wikimedia.org/wikipedia/commons/thumb/0/03/Ermita_de_Sant_Jeroni_%28Montserrat%29_02.jpg/1280px-Ermita_de_Sant_Jeroni_%28Montserrat%29_02.jpg',
        caption:
          'La ermita de Sant Jeroni y las agujas de Montserrat. Foto: Wikimedia Commons (Jordi_G), CC BY-SA 4.0',
        captionCa:
          "L'ermita de Sant Jeroni i les agulles de Montserrat. Foto: Wikimedia Commons (Jordi_G), CC BY-SA 4.0",
      },
    ],
  },
  "Montseny: Turó de l'Home des de Fontmartina": {
    driveKm: 66.0,
    driveMinutes: 67,
    transitMinutes: null,
    transitNote:
      'Sin transporte público directo hasta Fontmartina. Lo más cercano es el tren R2 Nord hasta Sant Celoni (unos 60 min desde Sants) y desde allí taxi o coche compartido.',
    transitNoteCa:
      "Sense transport públic directe fins a Fontmartina. El més proper és el tren R2 Nord fins a Sant Celoni (uns 60 min des de Sants) i des d'allà taxi o cotxe compartit.",
    fuelCostEur: 13.5,
    foodInfo:
      'En Fontmartina no hay bar ni tienda: lleva agua y comida. Lo más cercano es Sant Celoni.',
    foodInfoCa:
      'A Fontmartina no hi ha bar ni botiga: porta aigua i menjar. El més proper és Sant Celoni.',
    trailStatus: 'ABIERTO',
    trailStatusNote:
      'En invierno puede haber hielo y nieve en la cresta: consulta el parte antes de salir y lleva capas de abrigo.',
    trailStatusNoteCa:
      "A l'hivern hi pot haver gel i neu a la cresta: consulta el parte abans de sortir i porta capes d'abric.",
    photos: [
      {
        imageUrl:
          'https://thumb.wikimedia.org/wikipedia/commons/thumb/e/eb/Observatori_Turo_de_l%27Home.JPG/1280px-Observatori_Turo_de_l%27Home.JPG',
        caption:
          "El observatorio del Turó de l'Home. Foto: Wikimedia Commons (Daga), CC BY-SA 3.0",
        captionCa:
          "L'observatori del Turó de l'Home. Foto: Wikimedia Commons (Daga), CC BY-SA 3.0",
      },
      {
        imageUrl:
          'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/Antenas_militars_Turo_de_l%27Home_1977.jpg/1280px-Antenas_militars_Turo_de_l%27Home_1977.jpg',
        caption:
          "Las antenas del Turó de l'Home en 1977. Foto: Wikimedia Commons (Daga), CC BY-SA 3.0",
        captionCa:
          "Les antenes del Turó de l'Home el 1977. Foto: Wikimedia Commons (Daga), CC BY-SA 3.0",
      },
    ],
  },
  'Garraf: Garraf – Vallcarca – Sitges': {
    driveKm: 29.4,
    driveMinutes: 31,
    transitMinutes: 35,
    transitNote:
      'Rodalies R2 Sud desde Sants o Passeig de Gràcia hasta Garraf, unos 35 min. Ojo: no todos los trenes paran en Garraf.',
    transitNoteCa:
      'Rodalies R2 Sud des de Sants o Passeig de Gràcia fins a Garraf, uns 35 min. Compte: no tots els trens paren a Garraf.',
    fuelCostEur: 6.0,
    foodInfo:
      'En Garraf hay restaurantes junto al puerto y la playa, y al final de la ruta, en Sitges, hay de todo.',
    foodInfoCa:
      'A Garraf hi ha restaurants al costat del port i la platja, i al final de la ruta, a Sitges, hi ha de tot.',
    trailStatus: 'ABIERTO',
    trailStatusNote: null,
    trailStatusNoteCa: null,
    photos: [
      {
        imageUrl:
          'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/87/La_Trinitat_des_de_Vallcarca_-_P1060005.jpg/1280px-La_Trinitat_des_de_Vallcarca_-_P1060005.jpg',
        caption:
          'La ermita de la Trinitat desde Vallcarca. Foto: Wikimedia Commons (Pere prlpz), CC BY-SA 4.0',
        captionCa:
          "L'ermita de la Trinitat des de Vallcarca. Foto: Wikimedia Commons (Pere prlpz), CC BY-SA 4.0",
      },
      {
        imageUrl: 'https://upload.wikimedia.org/wikipedia/commons/f/f6/Vallcarca3.JPG',
        caption: 'Vallcarca. Foto: Wikimedia Commons (Xufanc), CC BY-SA 3.0',
        captionCa: 'Vallcarca. Foto: Wikimedia Commons (Xufanc), CC BY-SA 3.0',
      },
    ],
  },
  'Sant Llorenç del Munt: La Mola por el Camí dels Monjos': {
    driveKm: 38.4,
    driveMinutes: 45,
    transitMinutes: 60,
    transitNote:
      'FGC S1 desde Plaça de Catalunya hasta Terrassa Rambla (unos 40 min) + autobús a Matadepera (unos 20 min). Sin tren directo a Matadepera.',
    transitNoteCa:
      'FGC S1 des de Plaça de Catalunya fins a Terrassa Rambla (uns 40 min) + autobús a Matadepera (uns 20 min). Sense tren directe a Matadepera.',
    fuelCostEur: 8.0,
    foodInfo:
      'En la cima hay un pequeño bar-restaurante en el monasterio, abierto en temporada; en Matadepera hay bares y restaurantes.',
    foodInfoCa:
      'Al cim hi ha un petit bar-restaurant al monestir, obert en temporada; a Matadepera hi ha bars i restaurants.',
    trailStatus: 'ABIERTO',
    trailStatusNote: null,
    trailStatusNoteCa: null,
    photos: [
      {
        imageUrl:
          'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7d/La_Mola_Parc_Natural_de_Sant_Lloren%C3%A7_del_Munt.jpg/1280px-La_Mola_Parc_Natural_de_Sant_Lloren%C3%A7_del_Munt.jpg',
        caption:
          'La Mola y el monasterio de Sant Llorenç del Munt. Foto: Wikimedia Commons (Romang), CC BY 4.0',
        captionCa:
          'La Mola i el monestir de Sant Llorenç del Munt. Foto: Wikimedia Commons (Romang), CC BY 4.0',
      },
      {
        imageUrl:
          'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/52/La_Mola_de_Sant_Lloren%C3%A7_del_Munt_-_P1080433.jpg/1280px-La_Mola_de_Sant_Lloren%C3%A7_del_Munt_-_P1080433.jpg',
        caption:
          'La Mola desde el camino. Foto: Wikimedia Commons (Pere prlpz), CC BY-SA 4.0',
        captionCa:
          'La Mola des del camí. Foto: Wikimedia Commons (Pere prlpz), CC BY-SA 4.0',
      },
    ],
  },
  'Collserola: Baixador de Vallvidrera – Tibidabo – Carretera de les Aigües': {
    driveKm: 14.8,
    driveMinutes: 22,
    transitMinutes: 20,
    transitNote:
      'FGC S1/S2 desde Plaça de Catalunya hasta el Baixador de Vallvidrera, unos 20 min; trenes cada 10 min. El inicio es la misma estación.',
    transitNoteCa:
      "FGC S1/S2 des de Plaça de Catalunya fins al Baixador de Vallvidrera, uns 20 min; trens cada 10 min. L'inici és la mateixa estació.",
    fuelCostEur: 3.0,
    foodInfo:
      'En Vallvidrera hay bares y restaurantes, y en el Tibidabo también.',
    foodInfoCa:
      'A Vallvidrera hi ha bars i restaurants, i al Tibidabo també.',
    trailStatus: 'ABIERTO',
    trailStatusNote: null,
    trailStatusNoteCa: null,
    photos: [
      {
        imageUrl:
          'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7e/Barcelona_des_de_la_carretera_de_les_Aig%C3%BCes_-_20200524_215327.jpg/1280px-Barcelona_des_de_la_carretera_de_les_Aig%C3%BCes_-_20200524_215327.jpg',
        caption:
          'Barcelona desde la Carretera de les Aigües. Foto: Wikimedia Commons (Pere prlpz), CC BY-SA 3.0',
        captionCa:
          'Barcelona des de la Carretera de les Aigües. Foto: Wikimedia Commons (Pere prlpz), CC BY-SA 3.0',
      },
      {
        imageUrl:
          'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c6/Entrada_FGC_Carretera_de_les_Aig%C3%BCes.jpg/1280px-Entrada_FGC_Carretera_de_les_Aig%C3%BCes.jpg',
        caption:
          'La estación de FGC de la Carretera de les Aigües. Foto: Wikimedia Commons (Robot8A), CC BY-SA 4.0',
        captionCa:
          "L'estació de FGC de la Carretera de les Aigües. Foto: Wikimedia Commons (Robot8A), CC BY-SA 4.0",
      },
    ],
  },
  'Montserrat: Funicular de Sant Joan – Sant Jeroni – Monestir': {
    driveKm: 60.5,
    driveMinutes: 61,
    transitMinutes: 90,
    transitNote:
      'FGC R5 hasta Monistrol (unos 65 min) + cremallera hasta el monasterio (unos 15 min) + funicular de Sant Joan (unos 10 min); en total, alrededor de 1 h 30 min.',
    transitNoteCa:
      "FGC R5 fins a Monistrol (uns 65 min) + cremallera fins al monestir (uns 15 min) + funicular de Sant Joan (uns 10 min); en total, al voltant d'1 h 30 min.",
    fuelCostEur: 12.5,
    foodInfo: 'En el monasterio hay restaurante y cafetería.',
    foodInfoCa: 'Al monestir hi ha restaurant i cafeteria.',
    trailStatus: 'ABIERTO',
    trailStatusNote:
      'En invierno puede haber hielo y niebla en la parte alta: consulta el parte antes de salir.',
    trailStatusNoteCa:
      "A l'hivern hi pot haver gel i boira a la part alta: consulta el parte abans de sortir.",
    photos: [
      {
        imageUrl:
          'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c1/Montserrat_-_Santa_Maria_de_Montserrat_-_Monestir_de_Montserrat_-_View_South_-_Estaci%C3%B3_superior_del_Funicular_de_Sant_Joan.jpg/1280px-Montserrat_-_Santa_Maria_de_Montserrat_-_Monestir_de_Montserrat_-_View_South_-_Estaci%C3%B3_superior_del_Funicular_de_Sant_Joan.jpg',
        caption:
          'La estación superior del funicular de Sant Joan. Foto: Wikimedia Commons (Txllxt TxllxT), CC BY-SA 4.0',
        captionCa:
          "L'estació superior del funicular de Sant Joan. Foto: Wikimedia Commons (Txllxt TxllxT), CC BY-SA 4.0",
      },
      {
        imageUrl:
          'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b9/Montserrat_Sant_Joan_Funicular_06.jpg/1280px-Montserrat_Sant_Joan_Funicular_06.jpg',
        caption:
          'El funicular de Sant Joan. Foto: Wikimedia Commons (Ad Meskens), CC BY-SA 4.0',
        captionCa:
          'El funicular de Sant Joan. Foto: Wikimedia Commons (Ad Meskens), CC BY-SA 4.0',
      },
    ],
  },
};
