/**
 * Sendera — coordenadas y guías de las 7 rutas del seed (Fase 5).
 *
 * Las coordenadas son del punto de inicio de cada ruta, verificadas
 * con geocodificación o fuentes abiertas (ver el comentario de cada
 * ruta). Las guías están redactadas con palabras propias y son
 * coherentes con la distancia, el desnivel, la duración y la
 * dificultad que cada ruta ya tiene en el seed.
 *
 * Contenido bilingüe: cada ruta lleva su descripción y su guía en
 * español (description / guide) y en catalán (descriptionCa /
 * guideCa). El título es el mismo en los dos idiomas: es un
 * topónimo y no se traduce. El seed (src/lib/seed.ts) siembra los
 * dos idiomas y la migración de datos bilingüe rellena las rutas
 * que ya existen en producción. El frontend muestra el catalán
 * cuando el idioma es ca y el español en caso contrario (con
 * fallback al español si falta el catalán).
 *
 * Las 4 rutas de Wikiloc (Garraf, La Mola, Vallvidrera–Tibidabo y
 * Funicular de Sant Joan) mantienen su atribución: sus datos son
 * orientativos y proceden de rutas públicas de Wikiloc (wikiloc.com).
 *
 * Lo usa el seed (src/lib/seed.ts) para BDs nuevas y la migración
 * de datos de la Fase 5 para rellenar las rutas que ya existen en
 * producción. Las claves son los títulos exactos del seed.
 */

export interface RouteGuideData {
  latitude: number;
  longitude: number;
  guide: string;
  descriptionCa: string;
  guideCa: string;
}

export const ROUTE_GUIDES: Record<string, RouteGuideData> = {
  'Collserola: Tibidabo - Vallvidrera': {
    // Plaça del Tibidabo, Barcelona (geocodificación, match de calle).
    latitude: 41.42152,
    longitude: 2.11907,
    guide: `Cómo llegar: en autobús hasta la Plaça del Tibidabo o en el funicular del Tibidabo desde la Plaça del Doctor Andreu; también se puede subir andando desde Vallcarca por el Camí de Vallvidrera. El punto de inicio es la Plaça del Tibidabo, junto al parque de atracciones y la iglesia del Sagrat Cor.

Recorrido: desde la plaza se baja por los senderos del bosque de Collserola hacia la Torre de Collserola y el centro de información del parque, se sigue por pistas anchas entre pinos y encinas y se llega a Vallvidrera por el Camí de Can Calders. La vuelta se hace por el mismo eje, con una variante por la Font de la Budellera si se quiere alargar un poco el paseo.

Puntos de interés: las vistas de Barcelona y el mar desde el Tibidabo, la Torre de Collserola, la masía de Can Coll y el pueblo de Vallvidrera, con sus casas modernistas y su aire de montaña a veinte minutos de la ciudad.

Dificultad y consejos: ruta media de 12,5 km y 350 m de desnivel, unas 4 horas a ritmo tranquilo. Casi todo el recorrido es por sendero y pista en buen estado, sin pasos técnicos. Lleva agua: hay pocas fuentes fuera de Vallvidrera, y en verano conviene salir temprano porque las pistas altas dan poca sombra.`,
    descriptionCa:
      'Ruta circular per Collserola amb vistes a Barcelona, des del Tibidabo fins a Vallvidrera.',
    guideCa: `Com arribar-hi: amb autobús fins a la Plaça del Tibidabo o amb el funicular del Tibidabo des de la Plaça del Doctor Andreu; també s'hi pot pujar a peu des de Vallcarca pel Camí de Vallvidrera. El punt d'inici és la Plaça del Tibidabo, al costat del parc d'atraccions i de l'església del Sagrat Cor.

Recorregut: des de la plaça es baixa pels senders del bosc de Collserola cap a la Torre de Collserola i el centre d'informació del parc, se segueix per pistes amples entre pins i alzines i s'arriba a Vallvidrera pel Camí de Can Calders. La tornada es fa pel mateix eix, amb una variant per la Font de la Budellera si es vol allargar una mica el passeig.

Punts d'interès: les vistes de Barcelona i el mar des del Tibidabo, la Torre de Collserola, la masia de Can Coll i el poble de Vallvidrera, amb les seves cases modernistes i el seu aire de muntanya a vint minuts de la ciutat.

Dificultat i consells: ruta mitjana de 12,5 km i 350 m de desnivell, unes 4 hores a ritme tranquil. Gairebé tot el recorregut és per sender i pista en bon estat, sense passos tècnics. Porta aigua: hi ha poques fonts fora de Vallvidrera, i a l'estiu convé sortir d'hora perquè les pistes altes donen poca ombra.`,
  },
  'Montserrat: Sant Jeroni des de Monistrol': {
    // Estación FGC Monistrol de Montserrat (geocodificación, match de dirección completa).
    latitude: 41.61037,
    longitude: 1.84919,
    guide: `Cómo llegar: en tren FGC (línea R5) hasta Monistrol de Montserrat, o en coche hasta el aparcamiento junto a la estación. Desde allí se enlaza con el cremallera o se empieza a andar directamente por el Camí de les Aigües. El punto de inicio es la estación de FGC de Monistrol.

Recorrido: se sale de Monistrol por el sendero que remonta el torrente hacia el monasterio de Montserrat, se cruza el recinto del monasterio y se sigue por el Camí de Sant Jeroni, con sus escalones de piedra, hasta la ermita de Sant Jeroni. La cima, a 1.236 m, es el punto más alto de la montaña. La bajada se hace por el mismo camino o por la variante del Camí Nou de Sant Jeroni.

Puntos de interés: el monasterio de Montserrat y su basílica, las formaciones de conglomerado que hacen única a la montaña, el mirador de Sant Jeroni —con el Pirineo, el mar y, en días claros, Mallorca en el horizonte— y las ermitas del camino.

Dificultad y consejos: ruta difícil de 10,2 km y 720 m de desnivel, unas 5 horas. El desnivel se concentra en la subida al monasterio y en los escalones finales, que exigen piernas y buen calzado. Lleva agua suficiente y algo de comer: no hay servicios entre Monistrol y el monasterio. Evita los días de calor fuerte y de niebla espesa en la cresta.`,
    descriptionCa:
      'Pujada clàssica a Sant Jeroni, el punt més alt de Montserrat, amb vistes al Pirineu i al mar.',
    guideCa: `Com arribar-hi: amb tren FGC (línia R5) fins a Monistrol de Montserrat, o amb cotxe fins a l'aparcament de l'estació. Des d'allà s'enllaça amb el cremallera o es comença a caminar directament pel Camí de les Aigües. El punt d'inici és l'estació de FGC de Monistrol.

Recorregut: es surt de Monistrol pel sender que remunta el torrent cap al monestir de Montserrat, es travessa el recinte del monestir i se segueix pel Camí de Sant Jeroni, amb els seus graons de pedra, fins a l'ermita de Sant Jeroni. El cim, a 1.236 m, és el punt més alt de la muntanya. La baixada es fa pel mateix camí o per la variant del Camí Nou de Sant Jeroni.

Punts d'interès: el monestir de Montserrat i la seva basílica, les formacions de conglomerat que fan única la muntanya, el mirador de Sant Jeroni —amb el Pirineu, el mar i, en dies clars, Mallorca a l'horitzó— i les ermites del camí.

Dificultat i consells: ruta difícil de 10,2 km i 720 m de desnivell, unes 5 hores. El desnivell es concentra en la pujada al monestir i en els graons finals, que exigeixen cames i bon calçat. Porta prou aigua i alguna cosa per menjar: no hi ha serveis entre Monistrol i el monestir. Evita els dies de molta calor i de boira espessa a la cresta.`,
  },
  "Montseny: Turó de l'Home des de Fontmartina": {
    // Plana del Coll / Fontmartina, inicio del GR 5.2 (Diputació de
    // Barcelona, datos abiertos; Wikivoyage coincide: 41.757324, 2.426019).
    latitude: 41.75788,
    longitude: 2.42605,
    guide: `Cómo llegar: en coche por la carretera BV-5114 desde Sant Celoni hasta el aparcamiento de Fontmartina, junto al centro de información del Parc Natural del Montseny. No hay transporte público directo hasta el inicio, así que conviene compartir coche. El punto de inicio es la Plana del Coll, en Fontmartina, donde arranca el GR 5.2.

Recorrido: desde Fontmartina se sube por el hayedo del GR 5.2 hacia el Turó de l'Home, pasando por la Font del Ferro y el collado de Sant Marçal. La parte alta sale del bosque y sigue por la cresta, con el característico matorral de montaña, hasta el vértice geodésico de la cima (1.706 m). La bajada se hace por el mismo sendero, con una variante corta por el Turó de l'Home Petit si se quiere completar la cresta.

Puntos de interés: el hayedo de Fontmartina, uno de los mejor conservados del Montseny; las vistas desde la cima, que en días despejados llegan del Pirineo al mar; y el contraste entre el bosque atlántico de la umbría y el matorral mediterráneo de la solana.

Dificultad y consejos: ruta media de 9 km y 480 m de desnivel, unas 4 horas y media. El firme es bueno, de pista forestal y sendero, pero la cresta final es pedregosa y queda muy expuesta al viento. En invierno puede haber hielo y nieve: consulta el parte antes de salir y lleva capas de abrigo.`,
    descriptionCa:
      "Ruta al Turó de l'Home, sostre del Montseny, per fagedes i crestes amb vistes al Pirineu.",
    guideCa: `Com arribar-hi: amb cotxe per la carretera BV-5114 des de Sant Celoni fins a l'aparcament de Fontmartina, al costat del centre d'informació del Parc Natural del Montseny. No hi ha transport públic directe fins a l'inici, així que convé compartir cotxe. El punt d'inici és la Plana del Coll, a Fontmartina, on arrenca el GR 5.2.

Recorregut: des de Fontmartina es puja per la fageda del GR 5.2 cap al Turó de l'Home, passant per la Font del Ferro i el coll de Sant Marçal. La part alta surt del bosc i segueix per la cresta, amb el característic matollar de muntanya, fins al vèrtex geodèsic del cim (1.706 m). La baixada es fa pel mateix sender, amb una variant curta pel Turó de l'Home Petit si es vol completar la cresta.

Punts d'interès: la fageda de Fontmartina, una de les més ben conservades del Montseny; les vistes des del cim, que en dies clars arriben del Pirineu al mar; i el contrast entre el bosc atlàntic de l'obaga i el matollar mediterrani de la solana.

Dificultat i consells: ruta mitjana de 9 km i 480 m de desnivell, unes 4 hores i mitja. El ferm és bo, de pista forestal i sender, però la cresta final és pedregosa i queda molt exposada al vent. A l'hivern hi pot haver gel i neu: consulta el parte abans de sortir i porta capes d'abric.`,
  },
  'Garraf: Garraf – Vallcarca – Sitges': {
    // Plaça de l'Estació, Garraf (geocodificación).
    latitude: 41.2548,
    longitude: 1.90265,
    guide: `Cómo llegar: en tren de Rodalies (línea R2 Sud) hasta la estación de Garraf, o en coche hasta el aparcamiento junto a la estación. El punto de inicio es la Plaça de l'Estació de Garraf, en la costa.

Recorrido: desde la estación se sube al macizo del Garraf siguiendo las marcas blancas y rojas del GR-92, entre viñedos y monte mediterráneo de garric y palmito. El camino pasa por Vallcarca, con su antigua fábrica de cemento y la ermita, y continúa por la cresta con vistas constantes al mar hasta bajar a Sitges por el Camí de la Fita.

Puntos de interés: el contraste entre la piedra caliza blanca del Garraf y el azul del Mediterráneo, la ermita de la Trinitat de Vallcarca, las masías y las viñas del macizo, y la llegada a Sitges, perfecta para terminar con un baño o una comida junto al puerto.

Dificultad y consejos: ruta media de 15,5 km y 575 m de desnivel, unas 5 horas, y la más larga del grupo. El terreno es seco y pedregoso, con tramos sin sombra: en verano sal temprano, lleva al menos 1,5 litros de agua por persona y protégete del sol. Es lineal: la vuelta se hace en tren desde Sitges. Datos orientativos tomados de rutas públicas de Wikiloc (wikiloc.com).`,
    descriptionCa:
      "Recorregut lineal pel massís del Garraf seguint el GR-92, de l'estació de Garraf a Sitges entre vinyes, muntanya mediterrània i vistes al mar.",
    guideCa: `Com arribar-hi: amb tren de Rodalies (línia R2 Sud) fins a l'estació de Garraf, o amb cotxe fins a l'aparcament de l'estació. El punt d'inici és la Plaça de l'Estació de Garraf, a la costa.

Recorregut: des de l'estació es puja al massís del Garraf seguint les marques blanques i vermelles del GR-92, entre vinyes i muntanya mediterrània de garric i margalló. El camí passa per Vallcarca, amb la seva antiga fàbrica de ciment i l'ermita, i continua per la cresta amb vistes constants al mar fins a baixar a Sitges pel Camí de la Fita.

Punts d'interès: el contrast entre la pedra calcària blanca del Garraf i el blau de la Mediterrània, l'ermita de la Trinitat de Vallcarca, les masies i les vinyes del massís, i l'arribada a Sitges, perfecta per acabar amb un bany o un dinar al costat del port.

Dificultat i consells: ruta mitjana de 15,5 km i 575 m de desnivell, unes 5 hores, i la més llarga del grup. El terreny és sec i pedregós, amb trams sense ombra: a l'estiu surt d'hora, porta almenys 1,5 litres d'aigua per persona i protegeix-te del sol. És lineal: la tornada es fa amb tren des de Sitges. Dades orientatives extretes de rutes públiques de Wikiloc (wikiloc.com).`,
  },
  'Sant Llorenç del Munt: La Mola por el Camí dels Monjos': {
    // Camí dels Monjos, Matadepera (geocodificación).
    latitude: 41.61726,
    longitude: 2.01896,
    guide: `Cómo llegar: en coche hasta Matadepera (aparcamiento del Camí dels Monjos, junto a la carretera BV-1221) o en autobús desde Terrassa. El punto de inicio es el Camí dels Monjos, a la salida de Matadepera hacia el parque natural.

Recorrido: se sube por el Camí dels Monjos, el sendero histórico que usaban los monjes de Sant Llorenç, entre encinas y pinos y con tramos de escalones de piedra. El camino pasa por la Font de la Pola y el Coll d'Eres antes de llegar a la cima de La Mola (1.104 m), coronada por el monasterio románico de Sant Llorenç del Munt. La bajada se hace por el mismo camino.

Puntos de interés: el monasterio románico de Sant Llorenç del Munt, del siglo XI, en plena cima; las vistas de 360 grados sobre el Vallès, Montserrat y el Pirineo; y el paisaje de conglomerado rojizo, típico de Sant Llorenç del Munt.

Dificultad y consejos: ruta fácil de 5,9 km y 444 m de desnivel, unas 3 horas. Es corta pero la subida es constante, así que conviene tomársela con calma y con buen calzado: la piedra del camino resbala cuando está mojada. En la cima hay un pequeño bar-restaurante en el monasterio, abierto en temporada. Datos orientativos tomados de rutas públicas de Wikiloc (wikiloc.com).`,
    descriptionCa:
      'Pujada clàssica a la Mola, el sostre del Vallès Occidental, pel Camí dels Monjos des de Matadepera fins al monestir romànic del cim.',
    guideCa: `Com arribar-hi: amb cotxe fins a Matadepera (aparcament del Camí dels Monjos, al costat de la carretera BV-1221) o amb autobús des de Terrassa. El punt d'inici és el Camí dels Monjos, a la sortida de Matadepera cap al parc natural.

Recorregut: es puja pel Camí dels Monjos, el sender històric que feien servir els monjos de Sant Llorenç, entre alzines i pins i amb trams de graons de pedra. El camí passa per la Font de la Pola i el Coll d'Eres abans d'arribar al cim de la Mola (1.104 m), coronat pel monestir romànic de Sant Llorenç del Munt. La baixada es fa pel mateix camí.

Punts d'interès: el monestir romànic de Sant Llorenç del Munt, del segle XI, en ple cim; les vistes de 360 graus sobre el Vallès, Montserrat i el Pirineu; i el paisatge de conglomerat vermellós, típic de Sant Llorenç del Munt.

Dificultat i consells: ruta fàcil de 5,9 km i 444 m de desnivell, unes 3 hores. És curta però la pujada és constant, així que convé prendre-s'ho amb calma i amb bon calçat: la pedra del camí rellisca quan és mullada. Al cim hi ha un petit bar-restaurant al monestir, obert en temporada. Dades orientatives extretes de rutes públiques de Wikiloc (wikiloc.com).`,
  },
  'Collserola: Baixador de Vallvidrera – Tibidabo – Carretera de les Aigües': {
    // Estación Baixador de Vallvidrera (Wikipedia/Wikidata: 41°25'11"N, 2°05'50"E).
    latitude: 41.41979,
    longitude: 2.09729,
    guide: `Cómo llegar: en FGC (líneas S1/S2) hasta el Baixador de Vallvidrera, la parada más alta del recorrido urbano del tren. El punto de inicio es la propia estación, a las puertas del bosque de Collserola.

Recorrido: desde el Baixador se sube por senderos entre pinos hasta el Tibidabo, pasando por la Font de Can Borni y el mirador de la Torre de Collserola. Tras disfrutar de las vistas de la cima, se baja por el Camí de Vallvidrera y se enlaza con la Carretera de les Aigües, el paseo llano y panorámico que recorre la ladera de Collserola sobre Barcelona, hasta volver hacia el Baixador.

Puntos de interés: el Tibidabo y su iglesia del Sagrat Cor, la Carretera de les Aigües con sus vistas de toda la ciudad y el mar, y el bosque de Collserola, que se nota nada más bajar del tren.

Dificultad y consejos: ruta media de 11,2 km y 551 m de desnivel, unas 5 horas. La subida al Tibidabo es la parte exigente; el regreso por les Aigües es llano y muy agradecido. Es una ruta ideal para hacer en transporte público, sin coche, y muy popular los fines de semana: sal temprano si buscas tranquilidad. Datos orientativos tomados de rutas públicas de Wikiloc (wikiloc.com).`,
    descriptionCa:
      'Volta per Collserola des del Baixador de Vallvidrera: pujada al Tibidabo per senders i tornada per la Carretera de les Aigües amb vistes a Barcelona.',
    guideCa: `Com arribar-hi: amb FGC (línies S1/S2) fins al Baixador de Vallvidrera, la parada més alta del recorregut urbà del tren. El punt d'inici és la mateixa estació, a les portes del bosc de Collserola.

Recorregut: des del Baixador es puja per senders entre pins fins al Tibidabo, passant per la Font de Can Borni i el mirador de la Torre de Collserola. Després de gaudir de les vistes del cim, es baixa pel Camí de Vallvidrera i s'enllaça amb la Carretera de les Aigües, el passeig pla i panoràmic que recorre el vessant de Collserola sobre Barcelona, fins a tornar cap al Baixador.

Punts d'interès: el Tibidabo i la seva església del Sagrat Cor, la Carretera de les Aigües amb les seves vistes de tota la ciutat i el mar, i el bosc de Collserola, que es nota tot just baixar del tren.

Dificultat i consells: ruta mitjana d'11,2 km i 551 m de desnivell, unes 5 hores. La pujada al Tibidabo és la part exigent; la tornada per les Aigües és plana i molt agraïda. És una ruta ideal per fer amb transport públic, sense cotxe, i molt popular els caps de setmana: surt d'hora si busques tranquil·litat. Dades orientatives extretes de rutes públiques de Wikiloc (wikiloc.com).`,
  },
  'Montserrat: Funicular de Sant Joan – Sant Jeroni – Monestir': {
    // Estación superior del Funicular de Sant Joan (Outdooractive
    // 41.588800, 1.833309; Wikipedia 41.5886861, 1.8333417).
    latitude: 41.5888,
    longitude: 1.83331,
    guide: `Cómo llegar: en cremallera o en coche hasta el monasterio de Montserrat y desde allí en el funicular de Sant Joan hasta su estación superior. El punto de inicio es la estación superior del funicular, a 1.000 m de altitud.

Recorrido: desde la estación superior se sigue el camino señalizado hacia Sant Jeroni por el Pla dels Ocells, con sus agujas de conglomerado a ambos lados. La subida final, por escalones de piedra, lleva a la cima de Sant Jeroni (1.236 m). La bajada se hace por el Camí Vell, el sendero histórico que desciende entre ermitas y miradores hasta el monasterio.

Puntos de interés: el mirador de Sant Jeroni, el mejor balcón de Montserrat; las agujas del Pla dels Ocells; el monasterio y su basílica al final del recorrido; y el propio funicular, que ahorra el desnivel más duro de la montaña.

Dificultad y consejos: ruta fácil de 8,1 km y 261 m de desnivel, unas 4 horas, la más accesible para subir a Sant Jeroni. El funicular deja ya muy arriba, así que el esfuerzo es moderado, pero los escalones finales y el Camí Vell piden calzado con buen agarre. Consulta los horarios del funicular y del cremallera antes de salir para no quedarte sin bajada. Datos orientativos tomados de rutas públicas de Wikiloc (wikiloc.com).`,
    descriptionCa:
      "L'excursió clàssica de Montserrat: funicular fins a Sant Joan, cim de Sant Jeroni i baixada al monestir pel Camí Vell.",
    guideCa: `Com arribar-hi: amb cremallera o amb cotxe fins al monestir de Montserrat i des d'allà amb el funicular de Sant Joan fins a la seva estació superior. El punt d'inici és l'estació superior del funicular, a 1.000 m d'altitud.

Recorregut: des de l'estació superior se segueix el camí senyalitzat cap a Sant Jeroni pel Pla dels Ocells, amb les seves agulles de conglomerat a banda i banda. La pujada final, per graons de pedra, porta al cim de Sant Jeroni (1.236 m). La baixada es fa pel Camí Vell, el sender històric que descendeix entre ermites i miradors fins al monestir.

Punts d'interès: el mirador de Sant Jeroni, el millor balcó de Montserrat; les agulles del Pla dels Ocells; el monestir i la seva basílica al final del recorregut; i el mateix funicular, que estalvia el desnivell més dur de la muntanya.

Dificultat i consells: ruta fàcil de 8,1 km i 261 m de desnivell, unes 4 hores, la més accessible per pujar a Sant Jeroni. El funicular deixa ja molt amunt, així que l'esforç és moderat, però els graons finals i el Camí Vell demanen calçat amb bona adherència. Consulta els horaris del funicular i del cremallera abans de sortir per no quedar-te sense baixada. Dades orientatives extretes de rutes públiques de Wikiloc (wikiloc.com).`,
  },
};
