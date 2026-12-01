# GDD · «Servicio 091» (título provisional)

Juego de simulación táctica en 2D cenital con estética *blueprint* (plano técnico), protagonizado por la Policía Nacional de España. Proyecto personal para desarrollar y aprender.

## 1. Decisiones cerradas (entrevista)

| Tema | Decisión |
|---|---|
| Plataforma | Navegador (HTML5 + JS + Canvas), PC y móvil/táctil |
| Alcance | Juego completo con **Modo Historia** y **Modo Libre** (mundo abierto) |
| Vista | 3D en tercera persona (Patrulla) y cámara táctica elevada (UIP). Se conserva el 2D como respaldo si el dispositivo no admite WebGL |
| Estilo | Bajo polígono nocturno con tonos azules (antes: plano técnico). Cielo y niebla azul marino, ventanas iluminadas |
| Arte y sonido | Todo generado por código (modelos de bajo polígono con cajas + audio sintetizado). Cero assets externos. Única dependencia: Three.js r149 incluida en `vendor/` |
| Realismo | Simulador táctico estricto: protocolos y proporcionalidad evaluados |
| Uso de la fuerza | Escalera de respuesta (presencia → verbal → reducción → defensa → arma de fuego) con evaluación |
| Puntuación | Reputación doble: **Ciudadanía** y **Mandos** |
| Equipo | Distinto por unidad (ver §4) |
| Progresión | Equipamiento y habilidades por reputación **+** carrera por rangos |
| Tono | Híbrido: ligero en patrulla, dramático en UIP, tenso en GEO |
| Temas sensibles | Casos reales genéricos, sin nombres ni partidos, y dilemas morales donde el juego no da la razón a nadie |
| Dificultad | 3 niveles + opciones de accesibilidad |
| Fidelidad | Lo más fiel posible (sin escudo oficial ni logos exactos; se pueden añadir como asset propio) |
| Idioma | Español de España |

## 2. Modos de juego

### 2.1 Modo Historia (campaña)
Carrera del protagonista de agente a mando, con misiones guionizadas y dilemas. Se desbloquea por fases:
1. **Patrulla (Seguridad Ciudadana / Z)**: turnos, avisos, atestados.
2. **UIP (Antidisturbios)**: manifestaciones, cordones, desalojos.
3. **GEO**: planificación, asalto táctico, rehenes.

### 2.2 Modo Libre (mundo abierto, fuera de la historia)
Ciudad abierta persistente donde eliges unidad y juegas turnos sin guion:
- **Patrulla Z**: avisos de Central, control de identidad, altercados, persecuciones a pie y en vehículo.
- **UIP**: operaciones generadas (concentraciones, eventos deportivos, desalojos) sobre la misma ciudad.
- **GEO**: operaciones de alto riesgo generadas (barricada, rehenes, atrincherado) con fase de planificación.
- La carrera, la reputación y el equipamiento se comparten con la progresión del Modo Libre, pero **no afectan a la historia**.

## 3. Sistema central: escalera de respuesta y proporcionalidad

Principios de referencia (LO 2/1986, art. 5.2.c): **congruencia, oportunidad y proporcionalidad**. El arma de fuego solo se usa ante riesgo grave para la vida (art. 5.2.d).

| Nivel | Respuesta | Adecuado frente a |
|---|---|---|
| L0 | Presencia / observar | Cualquier situación |
| L1 | Órdenes verbales, documentación, cacheo | Sujeto colaborador o evasivo |
| L2 | Reducción y esposamiento | Sujeto evasivo, requisitoria o indicio de delito |
| L3 | Defensa extensible | Agresión física |
| L4 | Arma de fuego | Amenaza letal (arma) y solo como último recurso |

- Cada sujeto tiene **amenaza** (0 colabora, 1 evasivo, 2 agresivo, 3 armado) y **tensión** (0–100) que sube con el tiempo y con respuestas desproporcionadas.
- Fuerza **excesiva** → pérdida de reputación y puntuación. Fuerza **insuficiente** ante amenaza real → daño al agente.
- Cada intervención termina en un **informe** con valoración y feedback pedagógico.

## 4. Unidades (equipo y estilo propio)

| Unidad | Control | Peculiaridad |
|---|---|---|
| Patrulla Z | 1 agente + vehículo, mundo abierto | Avisos de Central, persecuciones, encuentros por turnos |
| UIP | Mando de **formaciones** (selección y órdenes, estilo táctico) | Barra de escalada de la multitud, cordones, material antidisturbios |
| GEO | **Planificación previa** + ejecución en tiempo real, estilo *Door Kickers* | Breaching, entrada multipunto, rehenes, francotirador |

## 5. Progresión

- **Rangos (Escala Básica → Ejecutiva):** Policía → Oficial de Policía → Subinspector → Inspector → Inspector Jefe. Se sube con XP de las intervenciones.
- **Equipamiento y habilidades** por rango y reputación (más aguante al correr, mejor manejo del vehículo, material especial, acceso a unidades).
- **Reputación doble:** Ciudadanía y Mandos (0–100). Condiciona los avisos y el acceso a unidades.

## 6. Hoja de ruta de desarrollo

| Fase | Contenido | Estado |
|---|---|---|
| 1 | Motor, ciudad abierta, Patrulla Z (libre), avisos, encuentros por turnos, persecuciones, reputación, rangos, guardado | ✅ Hecho |
| 1b | Hasta 3 avisos simultáneos con prioridad (urgente, media, baja): el jugador decide a cuál acudir y los urgentes se agravan | ✅ Hecho |
| 2 | UIP · Día de partido (acceso al estadio + incidentes en la grada) | ✅ Tercera versión |
| 3 | Modo Libre GEO v2: tres escenarios, tres dificultades, equipo que ayuda, minimapa | ✅ Hecho |
| 4 | Modo Historia v2: seis capítulos, relaciones, cuatro finales, selección de capítulos | ✅ Hecho |
| 3D | Paso a 3D con Three.js: ciudad con edificios, farolas y árboles, coches y personajes, cámara en tercera persona con seguimiento y giro, balizas de avisos, plaza UIP en 3D | ✅ Hecho |
| 5 | Pulido: dificultades, accesibilidad, equilibrado, más variedad de avisos | ⏳ |

## 7. Arquitectura técnica (sin dependencias)

```
juego/
  index.html        Menú, HUD, overlays y controles táctiles
  style.css         Tema blueprint
  js/core.js        Utilidades, entrada (teclado y táctil), audio sintetizado, guardado
  js/world.js       Ciudad procedural (manzanas, edificios, colisiones, minimapa)
  js/entities.js    Vehículos, tráfico, peatones, persecuciones
  js/encounter.js   Sistema de intervención por turnos y evaluación
  js/cases.js       Avisos por pasos (accidente, doméstica, ruidos, perdido, alarma, ebrio)
  js/uip.js         UIP · Día de partido (acceso e incidentes)
  js/render3d.js    Capa 3D (Three.js): ciudad, modelos, cámaras, calle UIP y vivienda GEO
  js/geo.js         Modo GEO (planificación, IA de hostiles, rehenes, equipo)
  js/story.js       Modo Historia (guion, decisiones, enlace de misiones)
  vendor/three.min.js  Three.js r149 (MIT), incluido para jugar sin conexión
  js/main.js        Bucle, avisos de Central, HUD, render y menús
  docs/GDD.md       Este documento
```

## 8. Diseño del Modo Libre UIP (primera versión)

- **Escenario:** plaza con una sede institucional al sur. La concentración llega por el norte en 3 oleadas (100 personas).
- **Multitud:** pacíficos (70 %), agitadores (20 %) y violentos (10 %). Cada persona tiene agresividad (0-100) visible por color (blanco, ámbar, rojo) que se contagia entre vecinos y sube con la presión, la provocación o el trato injusto.
- **Secciones (4):** Cordón A y B (escudos), Intervención (detenciones) y Material (pelotas de goma, 12 de munición). Cada una tiene cohesión: se erosiona bajo presión y, si llega a 0, el cordón se rompe unos segundos.
- **Órdenes:** Posición (L0), Aviso por megafonía (L1, 3 avisos con 10 s de espera), Avanzar (L2, exige 2 avisos o violencia clara cercana), Detener (L2, solo justificado sobre agresores) y Pelotas (L3, solo sobre un agresor identificado).
- **Dilemas:** familias con niños en el flanco (escoltar o mantener el cordón) y portavoz que pide leer un comunicado (negociar o denegar). El juego no da la razón a nadie: cada opción tiene coste y beneficio.
- **Evaluación:** heridos propios y ajenos, detenciones justificadas/injustificadas, desproporciones, integridad de la sede y avisos previos. Informe final con rango S-D, XP y reputación.
- **Controles:** toque o clic para seleccionar y ordenar; arrastrar para mover la cámara; teclas 1-4, Z/X/C/B, V y +/-.

## 9. Capa 3D y jugabilidad

- **Arquitectura:** la lógica sigue en 2D (x, y) y `render3d.js` la proyecta a 3D (x -> X, y -> Z, 1 px = 0.1 m). Así los modos y las reglas no cambian.
- **Rendimiento:** geometría fusionada por zonas (pocos dibujos), sin sombras dinámicas, niebla, resolución limitada a 1.5x y objetos lejanos ocultos.
- **Cámara de patrulla:** tercera persona que sigue al agente o al coche, con giro libre arrastrando, efecto de velocidad y sacudida en los choques.
- **Mejoras de jugabilidad:** movimiento relativo a la cámara, dirección del coche suavizada y menos brusca a alta velocidad, balizas luminosas de los avisos (rojo urgente, ámbar media, verde baja), flecha de guía hacia el aviso seleccionado y marcadores sobre los sospechosos.
- **UIP:** cámara táctica elevada; las órdenes se dan tocando el suelo 3D (rayo a un plano), con anillos de cohesión por sección y rango de las pelotas.

## 10. UIP · Día de partido (tercera versión)

Las dos versiones anteriores (órdenes a cuatro secciones desde arriba, y control directo de una línea de agentes) no resultaban divertidas, así que se sustituyeron por un operativo de seguridad en un estadio, con decisiones rápidas.
- **Fase 1 · Acceso (110 s):** cada aficionado llega a los tornos con pistas visibles (bulto sospechoso, aliento a alcohol, entrada de otro sector…). Acciones: PASAR, REVISAR (entrada y lista de sancionados), REGISTRAR (contenido), NEGAR y DETENER. REVISAR y REGISTRAR cuestan tiempo y la cola aprieta; si la presión llega al máximo hay avalancha y entran personas sin control.
- **Fase 2 · Grada (105 s):** lo que dejaste pasar reaparece como incidente (bengala, navaja, pelea, petardos, objetos lanzados) junto a imprevistos (invasión de campo, menor perdido, persona indispuesta). Cada incidente tiene respuestas graduadas con probabilidad de éxito y consecuencias; los graves empeoran si tardas.
- **Evaluación:** acierto en los accesos, resolución de incidentes, heridos y quejas. Informe con rango, XP y reputación.

## 11. GEO v2

- **Tres escenarios:** vivienda, oficina (salas acristaladas: se ve y se es visto a través del cristal) y almacén (cajas altas que dan cobertura y bloquean la visión).
- **Tres dificultades:** fácil (1 rehén, 2 hostiles), normal (2 rehenes, 3 hostiles) y difícil (3 rehenes, 5 hostiles, ejecuciones más rápidas, cabecilla con más resistencia).
- **Planificación:** plano, escenario, dificultad, acceso (principal cerrada, trasera que cruje, ventana), presupuesto de equipo (escudo, aturdidoras, cargas, ariete, cámara bajo puerta, observador) y negociación previa.
- **Ejecución:** cámara táctica elevada, niebla de guerra y minimapa que se descubre al explorar. Hostiles de varios tipos (guardia, cabecilla, nervioso) con ruido que alerta, rondas y ejecución de rehenes si la alerta se prolonga. Tu equipo esposa a los rendidos y asegura rehenes cuando se queda cerca.
- **Evaluación:** rehenes a salvo, detenciones frente a abatimientos, alerta, salud perdida y proporcionalidad, con bonificación por dificultad.

## 12. Modo Historia v2

Prólogo, seis capítulos y epílogo: **Primer turno** (patrulla), **Turno de noche** (dilema de la denuncia a un amigo del tutor), **Día de partido** (UIP), **Calle del Olmo** (GEO, con decisión sobre negociar), **Asuntos Internos** (interrogatorio según tus actos reales: sinceridad, excusas o silencio) y **La nave** (GEO final, más difícil si vas bien). La confianza de Mora, Vidal y Castro cambia el material disponible, los diálogos y el final (cuatro finales). Hay selección de capítulos para rejugar sin perder el progreso. Personajes y hechos ficticios.

## 13. Avisos de patrulla

Además de identidad, riña y persecución: **accidente de tráfico**, **violencia doméstica** (con tacto y protocolo de protección), **ruidos**, **persona desorientada**, **alarma en una joyería** y **persona ebria**. Son casos por pasos donde cada decisión tiene su explicación y su puntuación. Hasta tres avisos a la vez, con prioridad (urgente, media, baja).

## 14. Calidad y pruebas

- **Ajustes:** calidad gráfica automática (ajusta según los fotogramas por segundo), sonido, sacudida de cámara, botones táctiles grandes y consejos.
- **Cámara de patrulla** que no atraviesa edificios; recuperación si se pierde el contexto WebGL; el bucle principal sobrevive a errores puntuales.
- **Batería de pruebas automática** (Playwright, fuera del repositorio) que recorre: simulación aleatoria de patrulla, todos los casos de aviso, validez geométrica de los tres escenarios del GEO (sin puntos dentro de paredes, todas las salas conectadas), 27 combinaciones aleatorias de GEO, partidos completos de la UIP, la historia entera con selección de capítulos y pruebas táctiles.

## 15. Tráfico y peatones

- **Semáforos** en todos los cruces, con ciclo de 18 s (verde, ámbar, rojo y una fase de todo rojo). Los coches paran en la línea de detención con rojo y no cruzan con ámbar si pueden frenar.
- **Pasos de cebra** y líneas de detención en cada cruce. Los coches circulan por su carril (circulación por la derecha) y frenan ante peatones en el paso.
- **Peatones** que caminan por las aceras siguiendo las esquinas de las manzanas, esperan en el bordillo y solo cruzan por el paso con su verde y con tiempo suficiente. Hay variedad de estatura, mochilas y gorros.
- **Preferencia de la sirena:** con la sirena puesta, los vehículos cercanos se apartan a la derecha y se detienen hasta que pasas (salvo los que ya están dentro del cruce, que lo despejan). Los vehículos en fuga ignoran semáforos y cesiones.

## 16. Lugares de la ciudad

Además de parques, la plaza y la comisaría, el mapa tiene doce lugares con aspecto propio, marcados con colores en el minimapa y con un cartel en 3D:
- **Hospital** (cruz roja, ambulancias): al entrar en su zona, el agente recupera salud.
- **Gasolinera** (marquesina y surtidores): al entrar con el coche, se repara el vehículo.
- **Colegio** (pista con canastas), **mercadillo** (puestos con toldos de colores), **supermercado** (aparcamiento con coches), **estadio** (con césped, porterías y entrada), **parque de bomberos** (camiones), **iglesia** (con torre), **ayuntamiento** (columnas y bandera), **obras** (valla, grúa y materiales), **polideportivo** (pista) y **estación de autobuses** (marquesina y autobuses).
- Los avisos pueden ocurrir en estos lugares: alarma en el supermercado o la gasolinera, persona desorientada junto a la iglesia o el colegio, persona ebria en la estación o el estadio, ruidos en el polideportivo, accidente junto a la gasolinera o las obras. El título del aviso indica el lugar.
- Al entrar en un lugar aparece un aviso con su nombre.
