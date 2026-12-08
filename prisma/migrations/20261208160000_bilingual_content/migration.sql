-- Sendera — migración de contenido bilingüe (v0.6.0).
-- Añade los campos en catalán a rutas, quedadas y notificaciones,
-- rellena la descripción y la guía en catalán de las 7 rutas del
-- seed y corrige el título de Montseny (Turó de lHome -> Turó de
-- l'Home) y la descripción de la quedada de ejemplo (decía
-- "domingo" y la quedada es un martes).
-- Idempotente: ALTER ... ADD COLUMN IF NOT EXISTS y UPDATE por
-- título/descripción con WHERE; si la fila no existe o ya tiene
-- los valores, no actualiza nada. No toca los valores en español
-- (salvo las dos erratas) ni las coordenadas.

ALTER TABLE "routes" ADD COLUMN IF NOT EXISTS "descriptionCa" TEXT, ADD COLUMN IF NOT EXISTS "guideCa" TEXT;
ALTER TABLE "meetups" ADD COLUMN IF NOT EXISTS "descriptionCa" TEXT;
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "titleCa" TEXT, ADD COLUMN IF NOT EXISTS "messageCa" TEXT;

UPDATE "routes" SET "descriptionCa" = 'Ruta circular per Collserola amb vistes a Barcelona, des del Tibidabo fins a Vallvidrera.', "guideCa" = 'Com arribar-hi: amb autobús fins a la Plaça del Tibidabo o amb el funicular del Tibidabo des de la Plaça del Doctor Andreu; també s''hi pot pujar a peu des de Vallcarca pel Camí de Vallvidrera. El punt d''inici és la Plaça del Tibidabo, al costat del parc d''atraccions i de l''església del Sagrat Cor.

Recorregut: des de la plaça es baixa pels senders del bosc de Collserola cap a la Torre de Collserola i el centre d''informació del parc, se segueix per pistes amples entre pins i alzines i s''arriba a Vallvidrera pel Camí de Can Calders. La tornada es fa pel mateix eix, amb una variant per la Font de la Budellera si es vol allargar una mica el passeig.

Punts d''interès: les vistes de Barcelona i el mar des del Tibidabo, la Torre de Collserola, la masia de Can Coll i el poble de Vallvidrera, amb les seves cases modernistes i el seu aire de muntanya a vint minuts de la ciutat.

Dificultat i consells: ruta mitjana de 12,5 km i 350 m de desnivell, unes 4 hores a ritme tranquil. Gairebé tot el recorregut és per sender i pista en bon estat, sense passos tècnics. Porta aigua: hi ha poques fonts fora de Vallvidrera, i a l''estiu convé sortir d''hora perquè les pistes altes donen poca ombra.', "updatedAt" = NOW() WHERE "title" = 'Collserola: Tibidabo - Vallvidrera';

UPDATE "routes" SET "descriptionCa" = 'Pujada clàssica a Sant Jeroni, el punt més alt de Montserrat, amb vistes al Pirineu i al mar.', "guideCa" = 'Com arribar-hi: amb tren FGC (línia R5) fins a Monistrol de Montserrat, o amb cotxe fins a l''aparcament de l''estació. Des d''allà s''enllaça amb el cremallera o es comença a caminar directament pel Camí de les Aigües. El punt d''inici és l''estació de FGC de Monistrol.

Recorregut: es surt de Monistrol pel sender que remunta el torrent cap al monestir de Montserrat, es travessa el recinte del monestir i se segueix pel Camí de Sant Jeroni, amb els seus graons de pedra, fins a l''ermita de Sant Jeroni. El cim, a 1.236 m, és el punt més alt de la muntanya. La baixada es fa pel mateix camí o per la variant del Camí Nou de Sant Jeroni.

Punts d''interès: el monestir de Montserrat i la seva basílica, les formacions de conglomerat que fan única la muntanya, el mirador de Sant Jeroni —amb el Pirineu, el mar i, en dies clars, Mallorca a l''horitzó— i les ermites del camí.

Dificultat i consells: ruta difícil de 10,2 km i 720 m de desnivell, unes 5 hores. El desnivell es concentra en la pujada al monestir i en els graons finals, que exigeixen cames i bon calçat. Porta prou aigua i alguna cosa per menjar: no hi ha serveis entre Monistrol i el monestir. Evita els dies de molta calor i de boira espessa a la cresta.', "updatedAt" = NOW() WHERE "title" = 'Montserrat: Sant Jeroni des de Monistrol';

UPDATE "routes" SET "title" = 'Montseny: Turó de l''Home des de Fontmartina', "descriptionCa" = 'Ruta al Turó de l''Home, sostre del Montseny, per fagedes i crestes amb vistes al Pirineu.', "guideCa" = 'Com arribar-hi: amb cotxe per la carretera BV-5114 des de Sant Celoni fins a l''aparcament de Fontmartina, al costat del centre d''informació del Parc Natural del Montseny. No hi ha transport públic directe fins a l''inici, així que convé compartir cotxe. El punt d''inici és la Plana del Coll, a Fontmartina, on arrenca el GR 5.2.

Recorregut: des de Fontmartina es puja per la fageda del GR 5.2 cap al Turó de l''Home, passant per la Font del Ferro i el coll de Sant Marçal. La part alta surt del bosc i segueix per la cresta, amb el característic matollar de muntanya, fins al vèrtex geodèsic del cim (1.706 m). La baixada es fa pel mateix sender, amb una variant curta pel Turó de l''Home Petit si es vol completar la cresta.

Punts d''interès: la fageda de Fontmartina, una de les més ben conservades del Montseny; les vistes des del cim, que en dies clars arriben del Pirineu al mar; i el contrast entre el bosc atlàntic de l''obaga i el matollar mediterrani de la solana.

Dificultat i consells: ruta mitjana de 9 km i 480 m de desnivell, unes 4 hores i mitja. El ferm és bo, de pista forestal i sender, però la cresta final és pedregosa i queda molt exposada al vent. A l''hivern hi pot haver gel i neu: consulta el parte abans de sortir i porta capes d''abric.', "updatedAt" = NOW() WHERE "title" = 'Montseny: Turó de lHome des de Fontmartina';

UPDATE "routes" SET "descriptionCa" = 'Recorregut lineal pel massís del Garraf seguint el GR-92, de l''estació de Garraf a Sitges entre vinyes, muntanya mediterrània i vistes al mar.', "guideCa" = 'Com arribar-hi: amb tren de Rodalies (línia R2 Sud) fins a l''estació de Garraf, o amb cotxe fins a l''aparcament de l''estació. El punt d''inici és la Plaça de l''Estació de Garraf, a la costa.

Recorregut: des de l''estació es puja al massís del Garraf seguint les marques blanques i vermelles del GR-92, entre vinyes i muntanya mediterrània de garric i margalló. El camí passa per Vallcarca, amb la seva antiga fàbrica de ciment i l''ermita, i continua per la cresta amb vistes constants al mar fins a baixar a Sitges pel Camí de la Fita.

Punts d''interès: el contrast entre la pedra calcària blanca del Garraf i el blau de la Mediterrània, l''ermita de la Trinitat de Vallcarca, les masies i les vinyes del massís, i l''arribada a Sitges, perfecta per acabar amb un bany o un dinar al costat del port.

Dificultat i consells: ruta mitjana de 15,5 km i 575 m de desnivell, unes 5 hores, i la més llarga del grup. El terreny és sec i pedregós, amb trams sense ombra: a l''estiu surt d''hora, porta almenys 1,5 litres d''aigua per persona i protegeix-te del sol. És lineal: la tornada es fa amb tren des de Sitges. Dades orientatives extretes de rutes públiques de Wikiloc (wikiloc.com).', "updatedAt" = NOW() WHERE "title" = 'Garraf: Garraf – Vallcarca – Sitges';

UPDATE "routes" SET "descriptionCa" = 'Pujada clàssica a la Mola, el sostre del Vallès Occidental, pel Camí dels Monjos des de Matadepera fins al monestir romànic del cim.', "guideCa" = 'Com arribar-hi: amb cotxe fins a Matadepera (aparcament del Camí dels Monjos, al costat de la carretera BV-1221) o amb autobús des de Terrassa. El punt d''inici és el Camí dels Monjos, a la sortida de Matadepera cap al parc natural.

Recorregut: es puja pel Camí dels Monjos, el sender històric que feien servir els monjos de Sant Llorenç, entre alzines i pins i amb trams de graons de pedra. El camí passa per la Font de la Pola i el Coll d''Eres abans d''arribar al cim de la Mola (1.104 m), coronat pel monestir romànic de Sant Llorenç del Munt. La baixada es fa pel mateix camí.

Punts d''interès: el monestir romànic de Sant Llorenç del Munt, del segle XI, en ple cim; les vistes de 360 graus sobre el Vallès, Montserrat i el Pirineu; i el paisatge de conglomerat vermellós, típic de Sant Llorenç del Munt.

Dificultat i consells: ruta fàcil de 5,9 km i 444 m de desnivell, unes 3 hores. És curta però la pujada és constant, així que convé prendre-s''ho amb calma i amb bon calçat: la pedra del camí rellisca quan és mullada. Al cim hi ha un petit bar-restaurant al monestir, obert en temporada. Dades orientatives extretes de rutes públiques de Wikiloc (wikiloc.com).', "updatedAt" = NOW() WHERE "title" = 'Sant Llorenç del Munt: La Mola por el Camí dels Monjos';

UPDATE "routes" SET "descriptionCa" = 'Volta per Collserola des del Baixador de Vallvidrera: pujada al Tibidabo per senders i tornada per la Carretera de les Aigües amb vistes a Barcelona.', "guideCa" = 'Com arribar-hi: amb FGC (línies S1/S2) fins al Baixador de Vallvidrera, la parada més alta del recorregut urbà del tren. El punt d''inici és la mateixa estació, a les portes del bosc de Collserola.

Recorregut: des del Baixador es puja per senders entre pins fins al Tibidabo, passant per la Font de Can Borni i el mirador de la Torre de Collserola. Després de gaudir de les vistes del cim, es baixa pel Camí de Vallvidrera i s''enllaça amb la Carretera de les Aigües, el passeig pla i panoràmic que recorre el vessant de Collserola sobre Barcelona, fins a tornar cap al Baixador.

Punts d''interès: el Tibidabo i la seva església del Sagrat Cor, la Carretera de les Aigües amb les seves vistes de tota la ciutat i el mar, i el bosc de Collserola, que es nota tot just baixar del tren.

Dificultat i consells: ruta mitjana d''11,2 km i 551 m de desnivell, unes 5 hores. La pujada al Tibidabo és la part exigent; la tornada per les Aigües és plana i molt agraïda. És una ruta ideal per fer amb transport públic, sense cotxe, i molt popular els caps de setmana: surt d''hora si busques tranquil·litat. Dades orientatives extretes de rutes públiques de Wikiloc (wikiloc.com).', "updatedAt" = NOW() WHERE "title" = 'Collserola: Baixador de Vallvidrera – Tibidabo – Carretera de les Aigües';

UPDATE "routes" SET "descriptionCa" = 'L''excursió clàssica de Montserrat: funicular fins a Sant Joan, cim de Sant Jeroni i baixada al monestir pel Camí Vell.', "guideCa" = 'Com arribar-hi: amb cremallera o amb cotxe fins al monestir de Montserrat i des d''allà amb el funicular de Sant Joan fins a la seva estació superior. El punt d''inici és l''estació superior del funicular, a 1.000 m d''altitud.

Recorregut: des de l''estació superior se segueix el camí senyalitzat cap a Sant Jeroni pel Pla dels Ocells, amb les seves agulles de conglomerat a banda i banda. La pujada final, per graons de pedra, porta al cim de Sant Jeroni (1.236 m). La baixada es fa pel Camí Vell, el sender històric que descendeix entre ermites i miradors fins al monestir.

Punts d''interès: el mirador de Sant Jeroni, el millor balcó de Montserrat; les agulles del Pla dels Ocells; el monestir i la seva basílica al final del recorregut; i el mateix funicular, que estalvia el desnivell més dur de la muntanya.

Dificultat i consells: ruta fàcil de 8,1 km i 261 m de desnivell, unes 4 hores, la més accessible per pujar a Sant Jeroni. El funicular deixa ja molt amunt, així que l''esforç és moderat, però els graons finals i el Camí Vell demanen calçat amb bona adherència. Consulta els horaris del funicular i del cremallera abans de sortir per no quedar-te sense baixada. Dades orientatives extretes de rutes públiques de Wikiloc (wikiloc.com).', "updatedAt" = NOW() WHERE "title" = 'Montserrat: Funicular de Sant Joan – Sant Jeroni – Monestir';

UPDATE "meetups" SET "description" = 'Quedada por Collserola. Ritmo tranquilo.', "descriptionCa" = 'Trobada per Collserola. Ritme tranquil.', "updatedAt" = NOW() WHERE "description" = 'Quedada de domingo por Collserola. Ritmo tranquilo.';
