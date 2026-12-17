/**
 * Sendera — repertorio ampliado de rutas (dic 2026).
 *
 * 12 rutas reales más, desde la ciudad y alrededores, con datos
 * orientativos contrastados en fuentes públicas (Wikiloc, AllTrails,
 * turismo de Vilanova, guías de Montserrat/Montseny; ver la nota de
 * cada guía). Cuando las fuentes varían, se usa la cifra más
 * conservadora y la guía lo dice.
 *
 * Llegada a producción: ensureExtraRoutes() se ejecuta al arrancar
 * (con SEED_ON_BOOT=true) y crea solo las rutas cuyo título aún no
 * existe. Es idempotente, no borra ni modifica nada y no necesita
 * credenciales: las rutas quedan a nombre de la organizadora del
 * seed si existe, o del primer ORGANIZER/ADMIN de la BD. Si no hay
 * ninguno, no hace nada.
 */
import { Difficulty, TrailStatus } from '@prisma/client';
import { prisma } from './prisma';

export interface ExtraRoute {
  title: string;
  description: string;
  descriptionCa: string;
  zone: string;
  distanceKm: number;
  elevationM: number;
  durationMin: number;
  difficulty: Difficulty;
  terrainType: string;
  latitude: number;
  longitude: number;
  guide: string;
  guideCa: string;
  transitMinutes: number | null;
  transitNote: string;
  transitNoteCa: string;
  foodInfo: string;
  foodInfoCa: string;
  trailStatus: TrailStatus;
  trailStatusNote: string | null;
  trailStatusNoteCa: string | null;
}

const COLLSEROLA_NOTE =
  'Consulta los avisos del Parc Natural de Collserola antes de ir: puede haber restricciones temporales en caminos forestales.';
const COLLSEROLA_NOTE_CA =
  'Consulta els avisos del Parc Natural de Collserola abans d’anar-hi: hi pot haver restriccions temporals als camins forestals.';

export const EXTRA_ROUTES: ExtraRoute[] = [
  {
    title: 'Barcelona: Montjuïc 360º (PR-C 229)',
    description:
      'Vuelta completa a la montaña de Montjuïc por el sendero homologado PR-C 229, del Poble Sec al Castell y los miradores, sin salir de Barcelona.',
    descriptionCa:
      'Volta completa a la muntanya de Montjuïc pel sender homologat PR-C 229, del Poble Sec al Castell i els miradors, sense sortir de Barcelona.',
    zone: 'Barcelona',
    distanceKm: 11.1,
    elevationM: 358,
    durationMin: 210,
    difficulty: 'FACIL',
    terrainType: 'Sendero urbano y pista',
    latitude: 41.3747,
    longitude: 2.1639,
    guide:
      'Cómo llegar: metro L2/L3 hasta Paral·lel; el inicio está en los Jardins de les Tres Xemeneies, en el Poble Sec.\n\nRecorrido: circular señalizada en blanco y amarillo (PR-C 229) que rodea Montjuïc pasando por el Mirador de Miramar, el Mirador de l’Alcalde, el Castell de Montjuïc, el Mirador del Migdia, el cementerio y los Jardins de Laribal. Es el primer sendero homologado por la FEEC dentro de la ciudad de Barcelona.\n\nConsejos: fácil pero larga; lleva agua, porque el tramo sur tiene poca sombra. Datos orientativos de rutas públicas de Wikiloc (11,1 km y 358 m en la versión actualizada del trazado).',
    guideCa:
      'Com arribar-hi: metro L2/L3 fins a Paral·lel; l’inici és als Jardins de les Tres Xemeneies, al Poble Sec.\n\nRecorregut: circular senyalitzada en blanc i groc (PR-C 229) que envolta Montjuïc passant pel Mirador de Miramar, el Mirador de l’Alcalde, el Castell de Montjuïc, el Mirador del Migdia, el cementiri i els Jardins de Laribal. És el primer sender homologat per la FEEC dins la ciutat de Barcelona.\n\nConsells: fàcil però llarga; porta aigua, perquè el tram sud té poca ombra. Dades orientatives de rutes públiques de Wikiloc (11,1 km i 358 m en la versió actualitzada del traçat).',
    transitMinutes: 15,
    transitNote: 'Metro L2/L3 hasta Paral·lel y 5 min a pie hasta los Jardins de les Tres Xemeneies.',
    transitNoteCa: 'Metro L2/L3 fins a Paral·lel i 5 min a peu fins als Jardins de les Tres Xemeneies.',
    foodInfo: 'Bares y restaurantes en el Poble Sec, al inicio y al final.',
    foodInfoCa: 'Bars i restaurants al Poble Sec, a l’inici i al final.',
    trailStatus: 'ABIERTO',
    trailStatusNote: null,
    trailStatusNoteCa: null,
  },
  {
    title: 'Collserola: Carretera de les Aigües (Plaça Mireia – Funicular)',
    description:
      'El balcón de Barcelona: pista casi llana sobre la ciudad entre la Plaça Mireia y la estación del funicular de Vallvidrera, ida y vuelta.',
    descriptionCa:
      'El balcó de Barcelona: pista gairebé plana sobre la ciutat entre la Plaça Mireia i l’estació del funicular de Vallvidrera, anada i tornada.',
    zone: 'Collserola',
    distanceKm: 7.8,
    elevationM: 45,
    durationMin: 105,
    difficulty: 'FACIL',
    terrainType: 'Pista de tierra',
    latitude: 41.3856,
    longitude: 2.1018,
    guide:
      'Cómo llegar: FGC S1/S2 hasta la parada Carretera de les Aigües del funicular de Vallvidrera, o autobús hasta la Plaça Mireia (Esplugues, junto al Hospital Sant Joan de Déu).\n\nRecorrido: antigua conducción de agua que recorre la ladera de Collserola casi a la misma altura. El tramo Plaça Mireia–funicular es el más bonito y transitado, con miradores sobre Barcelona y el mar; se hace ida y vuelta por la misma pista.\n\nConsejos: comparte pista con bicicletas; sin apenas desnivel, apta para empezar. Datos orientativos (7,8 km y 45 m ida y vuelta según guías públicas; la pista completa es más larga).',
    guideCa:
      'Com arribar-hi: FGC S1/S2 fins a la parada Carretera de les Aigües del funicular de Vallvidrera, o autobús fins a la Plaça Mireia (Esplugues, vora l’Hospital Sant Joan de Déu).\n\nRecorregut: antiga conducció d’aigua que recorre el vessant de Collserola gairebé a la mateixa alçada. El tram Plaça Mireia–funicular és el més bonic i transitat, amb miradors sobre Barcelona i el mar; es fa anada i tornada per la mateixa pista.\n\nConsells: comparteix pista amb bicicletes; sense gairebé desnivell, apta per començar. Dades orientatives (7,8 km i 45 m anada i tornada segons guies públiques; la pista completa és més llarga).',
    transitMinutes: 25,
    transitNote: 'FGC S1/S2 desde Plaça de Catalunya hasta Peu del Funicular y funicular de Vallvidrera hasta Carretera de les Aigües.',
    transitNoteCa: 'FGC S1/S2 des de Plaça de Catalunya fins a Peu del Funicular i funicular de Vallvidrera fins a Carretera de les Aigües.',
    foodInfo: 'Sin bares en la pista; cafeterías en Esplugues y en Vallvidrera.',
    foodInfoCa: 'Sense bars a la pista; cafeteries a Esplugues i a Vallvidrera.',
    trailStatus: 'PRECAUCION',
    trailStatusNote: COLLSEROLA_NOTE,
    trailStatusNoteCa: COLLSEROLA_NOTE_CA,
  },
  {
    title: 'Collserola: Sant Pere Màrtir desde la Plaça Mireia',
    description:
      'Circular corta a la cima de Sant Pere Màrtir (389 m), atalaya sobre Barcelona, el delta del Llobregat y el Garraf, desde la Plaça Mireia.',
    descriptionCa:
      'Circular curta al cim de Sant Pere Màrtir (389 m), talaia sobre Barcelona, el delta del Llobregat i el Garraf, des de la Plaça Mireia.',
    zone: 'Collserola',
    distanceKm: 6.3,
    elevationM: 327,
    durationMin: 145,
    difficulty: 'FACIL',
    terrainType: 'Sendero y pista',
    latitude: 41.3856,
    longitude: 2.1018,
    guide:
      'Cómo llegar: autobús hasta la Plaça Mireia de Esplugues, junto al Hospital Sant Joan de Déu; inicio del Camí de les Aigües.\n\nRecorrido: subida a Sant Pere Màrtir, con restos de la ermita y de una batería antiaérea, y bajada por las crestas hacia la riera de Sant Just y el Camí dels Ametllers. La cima marca el límite entre Barcelona, Esplugues y Sant Just Desvern.\n\nConsejos: la subida y la bajada a Can Fatjó son fuertes para ser ruta fácil; senderos embarrados tras lluvias. Datos orientativos de Natura Local (6,3 km, 327 m, 2 h 25 min).',
    guideCa:
      'Com arribar-hi: autobús fins a la Plaça Mireia d’Esplugues, vora l’Hospital Sant Joan de Déu; inici del Camí de les Aigües.\n\nRecorregut: pujada a Sant Pere Màrtir, amb restes de l’ermita i d’una bateria antiaèria, i baixada per les crestes cap a la riera de Sant Just i el Camí dels Ametllers. El cim marca el límit entre Barcelona, Esplugues i Sant Just Desvern.\n\nConsells: la pujada i la baixada a Can Fatjó són fortes per ser ruta fàcil; senders enfangats després de pluges. Dades orientatives de Natura Local (6,3 km, 327 m, 2 h 25 min).',
    transitMinutes: 35,
    transitNote: 'Autobús metropolitano hasta la Plaça Mireia (Esplugues), junto al Hospital Sant Joan de Déu.',
    transitNoteCa: 'Autobús metropolità fins a la Plaça Mireia (Esplugues), vora l’Hospital Sant Joan de Déu.',
    foodInfo: 'Bares en Esplugues y Sant Just; nada en la cima.',
    foodInfoCa: 'Bars a Esplugues i Sant Just; res al cim.',
    trailStatus: 'PRECAUCION',
    trailStatusNote: COLLSEROLA_NOTE,
    trailStatusNoteCa: COLLSEROLA_NOTE_CA,
  },
  {
    title: 'Collserola: Pantà de Vallvidrera desde el Baixador',
    description:
      'Paseo circular y sombreado desde la estación del Baixador de Vallvidrera hasta el embalse modernista del Pantà de Vallvidrera.',
    descriptionCa:
      'Passeig circular i ombrívol des de l’estació del Baixador de Vallvidrera fins a l’embassament modernista del Pantà de Vallvidrera.',
    zone: 'Collserola',
    distanceKm: 1.9,
    elevationM: 47,
    durationMin: 60,
    difficulty: 'FACIL',
    terrainType: 'Sendero',
    latitude: 41.4205,
    longitude: 2.1015,
    guide:
      'Cómo llegar: FGC S1/S2 hasta Baixador de Vallvidrera; la ruta empieza junto a la estación.\n\nRecorrido: circular corta entre encinas y robles hasta el Pantà de Vallvidrera, embalse de 1865 que abastecía Sarrià, con la casa del guarda y la boca de la Mina Grott. Ideal como primera salida o con niños.\n\nConsejos: muy accesible y casi llana. Datos orientativos de AllTrails (1,9 km y 47 m).',
    guideCa:
      'Com arribar-hi: FGC S1/S2 fins a Baixador de Vallvidrera; la ruta comença vora l’estació.\n\nRecorregut: circular curta entre alzines i roures fins al Pantà de Vallvidrera, embassament de 1865 que abastia Sarrià, amb la casa del guarda i la boca de la Mina Grott. Ideal com a primera sortida o amb nens.\n\nConsells: molt accessible i gairebé plana. Dades orientatives d’AllTrails (1,9 km i 47 m).',
    transitMinutes: 25,
    transitNote: 'FGC S1/S2 desde Plaça de Catalunya hasta Baixador de Vallvidrera (unos 20 min).',
    transitNoteCa: 'FGC S1/S2 des de Plaça de Catalunya fins a Baixador de Vallvidrera (uns 20 min).',
    foodInfo: 'Pequeños bares en Vallvidrera, a unos minutos de la estación.',
    foodInfoCa: 'Petits bars a Vallvidrera, a uns minuts de l’estació.',
    trailStatus: 'PRECAUCION',
    trailStatusNote: COLLSEROLA_NOTE,
    trailStatusNoteCa: COLLSEROLA_NOTE_CA,
  },
  {
    title: 'Collserola: Cerdanyola – Can Coll – Pantà de Can Coll',
    description:
      'Circular suave por la vertiente del Vallès de Collserola: riera de Sant Cugat, área de lleure de Can Coll y su pantano, desde Cerdanyola.',
    descriptionCa:
      'Circular suau pel vessant del Vallès de Collserola: riera de Sant Cugat, àrea de lleure de Can Coll i el seu pantà, des de Cerdanyola.',
    zone: 'Collserola',
    distanceKm: 11.6,
    elevationM: 157,
    durationMin: 220,
    difficulty: 'FACIL',
    terrainType: 'Pista forestal y sendero',
    latitude: 41.4914,
    longitude: 2.1403,
    guide:
      'Cómo llegar: Rodalies R4/R7 hasta Cerdanyola del Vallès; la ruta entra al parque por el Parc de la Riera.\n\nRecorrido: circular casi llana por rieras y bosques hasta el Pantà de Can Coll, la Font de Sant Pau y el Turó de Can Coll, con vuelta por Can Coll, el centro de educación ambiental del parque.\n\nConsejos: larga pero sin desnivel; buena para ritmo tranquilo. Datos orientativos de Wikiloc (11,58 km y 157 m).',
    guideCa:
      'Com arribar-hi: Rodalies R4/R7 fins a Cerdanyola del Vallès; la ruta entra al parc pel Parc de la Riera.\n\nRecorregut: circular gairebé plana per rieres i boscos fins al Pantà de Can Coll, la Font de Sant Pau i el Turó de Can Coll, amb tornada per Can Coll, el centre d’educació ambiental del parc.\n\nConsells: llarga però sense desnivell; bona per a ritme tranquil. Dades orientatives de Wikiloc (11,58 km i 157 m).',
    transitMinutes: 35,
    transitNote: 'Rodalies R4/R7 desde Barcelona hasta Cerdanyola del Vallès (unos 25 min) y paseo hasta el Parc de la Riera.',
    transitNoteCa: 'Rodalies R4/R7 des de Barcelona fins a Cerdanyola del Vallès (uns 25 min) i passeig fins al Parc de la Riera.',
    foodInfo: 'Bares y restaurantes en Cerdanyola; área de picnic en Can Coll.',
    foodInfoCa: 'Bars i restaurants a Cerdanyola; àrea de pícnic a Can Coll.',
    trailStatus: 'PRECAUCION',
    trailStatusNote: COLLSEROLA_NOTE,
    trailStatusNoteCa: COLLSEROLA_NOTE_CA,
  },
  {
    title: 'Serralada de Marina: Turó de les Maleses desde Can Ruti',
    description:
      'Subida al poblado ibérico del Turó de les Maleses (464 m) y la Coscollada, con vistas al Maresme y al Vallès, desde el hospital de Can Ruti.',
    descriptionCa:
      'Pujada al poblat ibèric del Turó de les Maleses (464 m) i la Coscollada, amb vistes al Maresme i al Vallès, des de l’hospital de Can Ruti.',
    zone: 'Serralada de Marina',
    distanceKm: 5.6,
    elevationM: 298,
    durationMin: 150,
    difficulty: 'FACIL',
    terrainType: 'Sendero',
    latitude: 41.4839,
    longitude: 2.2378,
    guide:
      'Cómo llegar: autobús hasta el Hospital Germans Trias i Pujol (Can Ruti, Badalona); el camino de la Font de l’Amigó sale junto a la rotonda de autobuses.\n\nRecorrido: se sigue el GR-92 hasta la Font de l’Amigó, se sube al Coll de la Malesa y por sendero a la cima del Turó de les Maleses, ocupada por las ruinas del poblado ibérico. La cresta continúa hasta la Coscollada y su torre de vigilancia.\n\nConsejos: tramos con pendiente y sauló resbaladizo; buen calzado. Datos orientativos de Wikiloc (5,59 km y 298 m).',
    guideCa:
      'Com arribar-hi: autobús fins a l’Hospital Germans Trias i Pujol (Can Ruti, Badalona); el camí de la Font de l’Amigó surt vora la rotonda d’autobusos.\n\nRecorregut: se segueix el GR-92 fins a la Font de l’Amigó, es puja al Coll de la Malesa i per sender al cim del Turó de les Maleses, ocupat per les ruïnes del poblat ibèric. La cresta continua fins a la Coscollada i la seva torre de vigilància.\n\nConsells: trams amb pendent i sauló relliscós; bon calçat. Dades orientatives de Wikiloc (5,59 km i 298 m).',
    transitMinutes: 45,
    transitNote: 'Metro L1 hasta Fondo o Rodalies hasta Badalona y autobús hasta Can Ruti (Hospital Germans Trias i Pujol).',
    transitNoteCa: 'Metro L1 fins a Fondo o Rodalies fins a Badalona i autobús fins a Can Ruti (Hospital Germans Trias i Pujol).',
    foodInfo: 'Cafeterías junto al hospital; nada en la cima.',
    foodInfoCa: 'Cafeteries vora l’hospital; res al cim.',
    trailStatus: 'PRECAUCION',
    trailStatusNote:
      'Consulta los avisos del Parc de la Serralada de Marina antes de ir: puede haber restricciones temporales.',
    trailStatusNoteCa:
      'Consulta els avisos del Parc de la Serralada de Marina abans d’anar-hi: hi pot haver restriccions temporals.',
  },
  {
    title: 'Montserrat: Creu de Sant Miquel desde el monasterio',
    description:
      'Paseo corto y panorámico del monasterio a la Creu de Sant Miquel y su capilla, el mirador clásico sobre el santuario y el valle del Llobregat.',
    descriptionCa:
      'Passeig curt i panoràmic del monestir a la Creu de Sant Miquel i la seva capella, el mirador clàssic sobre el santuari i la vall del Llobregat.',
    zone: 'Montserrat',
    distanceKm: 2.8,
    elevationM: 80,
    durationMin: 60,
    difficulty: 'FACIL',
    terrainType: 'Camino empedrado',
    latitude: 41.5933,
    longitude: 1.8372,
    guide:
      'Cómo llegar: FGC R5 desde Plaça d’Espanya hasta Monistrol de Montserrat y cremallera hasta el monasterio; el camino sale de la Plaça Abat Oliba.\n\nRecorrido: camino empedrado de Sant Miquel entre monumentos y encinar hasta el desvío de la Creu de Sant Miquel (1,4 km) y la capilla. Vuelta por el mismo camino; se puede alargar hacia el Pla de les Taràntules.\n\nConsejos: apta para casi todo el mundo; en verano, madrugar por el calor. Datos orientativos: 1,4 km y 80 m solo ida según guías públicas; aquí van ida y vuelta.',
    guideCa:
      'Com arribar-hi: FGC R5 des de Plaça d’Espanya fins a Monistrol de Montserrat i cremallera fins al monestir; el camí surt de la Plaça Abat Oliba.\n\nRecorregut: camí empedrat de Sant Miquel entre monuments i alzinar fins al desviament de la Creu de Sant Miquel (1,4 km) i la capella. Tornada pel mateix camí; es pot allargar cap al Pla de les Taràntules.\n\nConsells: apta per a gairebé tothom; a l’estiu, matinar per la calor. Dades orientatives: 1,4 km i 80 m només anada segons guies públiques; aquí van anada i tornada.',
    transitMinutes: 90,
    transitNote: 'FGC R5 desde Plaça d’Espanya hasta Monistrol de Montserrat (aprox. 1 h) y cremallera hasta el monasterio (15 min).',
    transitNoteCa: 'FGC R5 des de Plaça d’Espanya fins a Monistrol de Montserrat (aprox. 1 h) i cremallera fins al monestir (15 min).',
    foodInfo: 'Restaurantes y cafeterías en el recinto del monasterio.',
    foodInfoCa: 'Restaurants i cafeteries al recinte del monestir.',
    trailStatus: 'ABIERTO',
    trailStatusNote: null,
    trailStatusNoteCa: null,
  },
  {
    title: 'Montserrat: Camí dels Degotalls',
    description:
      'Sendero llano y umbrío bajo las paredes de la Trinitat, donde el agua gotea de la roca: el paseo más fácil de Montserrat.',
    descriptionCa:
      'Sender pla i ombrívol sota les parets de la Trinitat, on l’aigua degota de la roca: el passeig més fàcil de Montserrat.',
    zone: 'Montserrat',
    distanceKm: 2.6,
    elevationM: 25,
    durationMin: 60,
    difficulty: 'FACIL',
    terrainType: 'Sendero',
    latitude: 41.5945,
    longitude: 1.8345,
    guide:
      'Cómo llegar: FGC R5 desde Plaça d’Espanya hasta Monistrol de Montserrat y cremallera hasta el monasterio; el camino sale junto a la curva dels Apòstols.\n\nRecorrido: ida y vuelta paralela a la carretera pero por encima de ella, entre encinar, monumentos marianos y paredes que rezuman agua hasta la Roca dels Degotalls. Es el inicio del Camí de Santiago desde Montserrat.\n\nConsejos: sin desnivel apreciable, ideal con niños o como complemento de otra ruta. Datos orientativos: 1,3 km solo ida según guías públicas; aquí van ida y vuelta.',
    guideCa:
      'Com arribar-hi: FGC R5 des de Plaça d’Espanya fins a Monistrol de Montserrat i cremallera fins al monestir; el camí surt vora el revolt dels Apòstols.\n\nRecorregut: anada i tornada paral·lela a la carretera però per sobre, entre alzinar, monuments marians i parets que traspuen aigua fins a la Roca dels Degotalls. És l’inici del Camí de Santiago des de Montserrat.\n\nConsells: sense desnivell apreciable, ideal amb nens o com a complement d’una altra ruta. Dades orientatives: 1,3 km només anada segons guies públiques; aquí van anada i tornada.',
    transitMinutes: 90,
    transitNote: 'FGC R5 desde Plaça d’Espanya hasta Monistrol de Montserrat (aprox. 1 h) y cremallera hasta el monasterio (15 min).',
    transitNoteCa: 'FGC R5 des de Plaça d’Espanya fins a Monistrol de Montserrat (aprox. 1 h) i cremallera fins al monestir (15 min).',
    foodInfo: 'Restaurantes y cafeterías en el recinto del monasterio.',
    foodInfoCa: 'Restaurants i cafeteries al recinte del monestir.',
    trailStatus: 'ABIERTO',
    trailStatusNote: null,
    trailStatusNoteCa: null,
  },
  {
    title: 'Garraf: Camí de Ronda Sitges – Vilanova i la Geltrú (GR-92)',
    description:
      'Lineal costera entre Sitges y Vilanova por el GR-92: calas, puntas rocosas y el faro de Sant Cristòfol, con tren en los dos extremos.',
    descriptionCa:
      'Lineal costanera entre Sitges i Vilanova pel GR-92: cales, puntes rocoses i el far de Sant Cristòfol, amb tren als dos extrems.',
    zone: 'Garraf',
    distanceKm: 9,
    elevationM: 50,
    durationMin: 150,
    difficulty: 'FACIL',
    terrainType: 'Sendero costero',
    latitude: 41.2346,
    longitude: 1.8096,
    guide:
      'Cómo llegar: Rodalies R2 Sud hasta Sitges; se baja al paseo marítimo y se sigue el GR-92 hacia el sur. Final en la estación de Vilanova i la Geltrú.\n\nRecorrido: camino de ronda paralelo a la vía del tren, entre calas y puntas (Coves, Desenrocada, Grossa) hasta el faro de Sant Cristòfol y Vilanova. Señalizado en blanco y rojo.\n\nConsejos: casi sin sombra; gorra, agua y calzado cerrado, nada de chanclas. Datos de la ficha de turismo de Vilanova (9 km, ±50 m, 2 h 30 min); algunos tracks dan hasta 10 km según el inicio exacto.',
    guideCa:
      'Com arribar-hi: Rodalies R2 Sud fins a Sitges; es baixa al passeig marítim i se segueix el GR-92 cap al sud. Final a l’estació de Vilanova i la Geltrú.\n\nRecorregut: camí de ronda paral·lel a la via del tren, entre cales i puntes (Coves, Desenrocada, Grossa) fins al far de Sant Cristòfol i Vilanova. Senyalitzat en blanc i vermell.\n\nConsells: gairebé sense ombra; gorra, aigua i calçat tancat, res de xancletes. Dades de la fitxa de turisme de Vilanova (9 km, ±50 m, 2 h 30 min); alguns tracks donen fins a 10 km segons l’inici exacte.',
    transitMinutes: 40,
    transitNote: 'Rodalies R2 Sud desde Barcelona hasta Sitges (aprox. 40 min); vuelta en tren desde Vilanova i la Geltrú.',
    transitNoteCa: 'Rodalies R2 Sud des de Barcelona fins a Sitges (aprox. 40 min); tornada en tren des de Vilanova i la Geltrú.',
    foodInfo: 'Restaurantes en Sitges y en el puerto de Vilanova; nada en el tramo de calas.',
    foodInfoCa: 'Restaurants a Sitges i al port de Vilanova; res al tram de cales.',
    trailStatus: 'ABIERTO',
    trailStatusNote: null,
    trailStatusNoteCa: null,
  },
  {
    title: 'Garraf: Castelldefels – La Morella – Garraf (SL-C 99 y GR-92)',
    description:
      'Travesía exigente del macizo del Garraf: de Castelldefels a su cima, La Morella (594 m), y bajada al pueblo de Garraf, tren en ambos extremos.',
    descriptionCa:
      'Travessa exigent del massís del Garraf: de Castelldefels al seu cim, la Morella (594 m), i baixada al poble del Garraf, tren als dos extrems.',
    zone: 'Garraf',
    distanceKm: 17.6,
    elevationM: 656,
    durationMin: 330,
    difficulty: 'MEDIA',
    terrainType: 'Sendero de montaña',
    latitude: 41.2806,
    longitude: 1.9769,
    guide:
      'Cómo llegar: Rodalies R2 Sud hasta Castelldefels; se cruza el pueblo hasta Cal Ganxo, donde empieza el SL-C 99. Final en la estación de Garraf.\n\nRecorrido: subida por el Turó del Fanxó y el Puig del Pi hasta La Morella, la cima del macizo, y descenso por el GR-92 hasta el Garraf. Paisaje calcáreo agreste, con vistas al delta y a Montserrat en días claros.\n\nConsejos: sin fuentes ni sombra; evitar pleno verano y llevar agua de sobra. Datos orientativos de Wikiloc (17,64 km y 656 m).',
    guideCa:
      'Com arribar-hi: Rodalies R2 Sud fins a Castelldefels; es creua el poble fins a Cal Ganxo, on comença l’SL-C 99. Final a l’estació del Garraf.\n\nRecorregut: pujada pel Turó del Fanxó i el Puig del Pi fins a la Morella, el cim del massís, i descens pel GR-92 fins al Garraf. Paisatge calcari agrest, amb vistes al delta i a Montserrat en dies clars.\n\nConsells: sense fonts ni ombra; evitar ple estiu i portar aigua de sobres. Dades orientatives de Wikiloc (17,64 km i 656 m).',
    transitMinutes: 35,
    transitNote: 'Rodalies R2 Sud desde Barcelona hasta Castelldefels (aprox. 30 min); vuelta en tren desde Garraf.',
    transitNoteCa: 'Rodalies R2 Sud des de Barcelona fins a Castelldefels (aprox. 30 min); tornada en tren des del Garraf.',
    foodInfo: 'Bares en Castelldefels y en el Garraf; nada durante la travesía.',
    foodInfoCa: 'Bars a Castelldefels i al Garraf; res durant la travessa.',
    trailStatus: 'ABIERTO',
    trailStatusNote: null,
    trailStatusNoteCa: null,
  },
  {
    title: 'Montseny: Matagalls desde Collformic (GR 5.2)',
    description:
      'Subida directa al Matagalls (1.697 m), tercera cima del Montseny, por el GR 5.2 desde el puerto de Collformic: corta y siempre hacia arriba.',
    descriptionCa:
      'Pujada directa al Matagalls (1.697 m), tercer cim del Montseny, pel GR 5.2 des del coll de Collformic: curta i sempre cap amunt.',
    zone: 'Montseny',
    distanceKm: 7.2,
    elevationM: 550,
    durationMin: 210,
    difficulty: 'MEDIA',
    terrainType: 'Sendero de montaña',
    latitude: 41.7953,
    longitude: 2.3469,
    guide:
      'Cómo llegar: en coche hasta el aparcamiento de Collformic (BV-5301, entre El Brull y Sant Celoni). En transporte público es complicado: el Bus Parc a Collformic solo funciona en temporada de otoño según el parque; consúltalo antes.\n\nRecorrido: marcas blanca y roja del GR 5.2 por la loma: Creu dels Carlins, Pla de la Barraca, Coll de Llops y cima con la cruz de Verdaguer. Vuelta por el mismo camino, sin atajos: la ladera se está erosionando.\n\nConsejos: pendiente continua y poca sombra; en invierno puede haber nieve. Datos orientativos: 3,6 km y unos 550 m solo ida según guías del parque; aquí van ida y vuelta.',
    guideCa:
      'Com arribar-hi: amb cotxe fins a l’aparcament de Collformic (BV-5301, entre el Brull i Sant Celoni). En transport públic és complicat: el Bus Parc a Collformic només funciona en temporada de tardor segons el parc; consulta-ho abans.\n\nRecorregut: marques blanca i vermella del GR 5.2 per la carena: Creu dels Carlins, Pla de la Barraca, Coll de Llops i cim amb la creu de Verdaguer. Tornada pel mateix camí, sense dreceres: el vessant s’està erosionant.\n\nConsells: pendent continu i poca ombra; a l’hivern hi pot haver neu. Dades orientatives: 3,6 km i uns 550 m només anada segons guies del parc; aquí van anada i tornada.',
    transitMinutes: null,
    transitNote: 'Sin tren directo: coche hasta Collformic (BV-5301) o Bus Parc de temporada desde El Brull; consulta los horarios del parque.',
    transitNoteCa: 'Sense tren directe: cotxe fins a Collformic (BV-5301) o Bus Parc de temporada des del Brull; consulta els horaris del parc.',
    foodInfo: 'Nada en la cima ni en Collformic; bares en El Brull y Sant Celoni.',
    foodInfoCa: 'Res al cim ni a Collformic; bars al Brull i Sant Celoni.',
    trailStatus: 'ABIERTO',
    trailStatusNote: null,
    trailStatusNoteCa: null,
  },
  {
    title: 'Sant Llorenç del Munt: Montcau y Cova Simanya desde Coll d’Estenalles',
    description:
      'Circular a la segunda cima del parque, el Montcau (1.057 m), con la Cova Simanya y Els Òbits entre conglomerado rojizo.',
    descriptionCa:
      'Circular al segon cim del parc, el Montcau (1.057 m), amb la Cova Simanya i els Òbits entre conglomerat vermellós.',
    zone: 'Sant Llorenç del Munt',
    distanceKm: 9.5,
    elevationM: 600,
    durationMin: 210,
    difficulty: 'MEDIA',
    terrainType: 'Sendero de montaña',
    latitude: 41.6722,
    longitude: 2.0089,
    guide:
      'Cómo llegar: en coche hasta el Centre d’Informació del Coll d’Estenalles (BV-1221, entre Matadepera y Talamanca). En transporte público: FGC S1 hasta Terrassa y autobús hacia Matadepera, sin llegada directa al collado.\n\nRecorrido: subida al Montcau por el Coll d’Estella, descenso a la Cova Simanya, paso por Els Òbits y vuelta por el Coll d’Eres. Vistas de 360 grados sobre el Vallès, el Bages y Montserrat.\n\nConsejos: el conglomerado resbala mojado; evitar el descenso por el Sot de la Calçada sin experiencia. Datos orientativos de guías públicas (9,5 km y unos 600 m).',
    guideCa:
      'Com arribar-hi: amb cotxe fins al Centre d’Informació del Coll d’Estenalles (BV-1221, entre Matadepera i Talamanca). En transport públic: FGC S1 fins a Terrassa i autobús cap a Matadepera, sense arribada directa al coll.\n\nRecorregut: pujada al Montcau pel Coll d’Estella, descens a la Cova Simanya, pas pels Òbits i tornada pel Coll d’Eres. Vistes de 360 graus sobre el Vallès, el Bages i Montserrat.\n\nConsells: el conglomerat rellisca mullat; evitar el descens pel Sot de la Calçada sense experiència. Dades orientatives de guies públiques (9,5 km i uns 600 m).',
    transitMinutes: null,
    transitNote: 'Sin transporte público directo al Coll d’Estenalles: coche por la BV-1221 o FGC S1 a Terrassa + autobús a Matadepera y tramo final a pie o en taxi.',
    transitNoteCa: 'Sense transport públic directe al Coll d’Estenalles: cotxe per la BV-1221 o FGC S1 a Terrassa + autobús a Matadepera i tram final a peu o en taxi.',
    foodInfo: 'Centro de información en el collado; bares en Matadepera y Mura.',
    foodInfoCa: 'Centre d’informació al coll; bars a Matadepera i Mura.',
    trailStatus: 'ABIERTO',
    trailStatusNote: null,
    trailStatusNoteCa: null,
  },
];

/**
 * Crea las rutas del repertorio ampliado que aún no existan.
 * Idempotente por título; no borra ni actualiza las existentes.
 * Devuelve cuántas ha creado.
 */
export async function ensureExtraRoutes(): Promise<number> {
  const owner =
    (await prisma.user.findUnique({ where: { email: 'marta@sendera.test' } })) ??
    (await prisma.user.findFirst({
      where: { role: { in: ['ORGANIZER', 'ADMIN'] } },
      orderBy: { createdAt: 'asc' },
    }));
  if (!owner) {
    console.log('Rutas extra: no hay organizador ni admin en la BD, no se siembran.');
    return 0;
  }
  let created = 0;
  for (const route of EXTRA_ROUTES) {
    const existing = await prisma.route.findFirst({
      where: { title: route.title },
      select: { id: true },
    });
    if (existing) continue;
    await prisma.route.create({ data: { ...route, createdById: owner.id } });
    created += 1;
  }
  if (created > 0) {
    console.log(`Rutas extra: creadas ${created} de ${EXTRA_ROUTES.length} del repertorio ampliado.`);
  }
  return created;
}
