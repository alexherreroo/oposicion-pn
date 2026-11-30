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
| 2 | Modo Libre UIP: control directo de la línea de la sección en tercera persona, multitud con escalada, avisos por megafonía, pelotas de goma, detenciones, dilemas | ✅ Segunda versión (rehecha tras la primera, con control por órdenes desde arriba que resultaba confuso). Pendiente: más escenarios y material |
| 3 | Modo Libre GEO: planificación, breaching, rehenes, aturdidoras, cámara bajo puerta, francotirador | ✅ Primera versión (una vivienda con rehenes, distribución aleatoria). Pendiente: más inmuebles y escenarios |
| 4 | Modo Historia: guion, personajes, misiones encadenadas y dilemas | ✅ Primera versión (prólogo + 3 capítulos + epílogo). Pendiente: más capítulos y ramas |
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
  js/uip.js         Modo Libre UIP (multitudes, secciones, órdenes)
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

## 10. UIP v2: control directo

La primera versión (4 secciones dirigidas desde arriba con órdenes) resultaba confusa. Ahora:
- **Eres el jefe de la sección** y la línea de 10 agentes se forma a tu alrededor. Cámara en tercera persona detrás del cordón; arrastrar gira ligeramente la orientación de la línea.
- **Escenario:** una calle de 22 m que desemboca en la sede. Si la línea pierde agentes, se abren huecos y la multitud se cuela.
- **Controles:** joystick/WASD (avanzar o retroceder), AVISO (megafonía), ESCUDO (mantener: menos daño y desgaste, más lento), DETENER (a quien tienes delante, a corta distancia) y PELOTAS (al agresor señalado con el anillo rojo).
- **Reglas:** avanzar contra la multitud sin avisos suficientes ni violencia clara cuenta como desproporción; detener o disparar a quien no agrede penaliza y enfurece; el anillo ámbar marca el objetivo de DETENER y el rojo el de PELOTAS.

## 11. GEO: asalto a una vivienda

- **Planificación:** plano de la vivienda, tres accesos (puerta principal cerrada, trasera con riesgo de crujir, ventana), presupuesto de equipo (escudo, aturdidoras, cargas, ariete, cámara bajo puerta, francotirador/observador) y negociación previa opcional.
- **Ejecución:** cámara táctica elevada con niebla de guerra (los hostiles solo se ven con línea de visión o con cámara/francotirador). Hostiles que vigilan a los rehenes, un hostil que patrulla el pasillo y alertas por ruido.
- **Reglas:** ejecutar a un rehén si la alerta se prolonga junto a su guardián; dar voz de alto antes de disparar; abatir a quien se rinde o no es amenaza inminente es injustificado y se castiga; esposar rendidos; asegurar rehenes sin hostiles activos cerca.
- **Evaluación:** rehenes a salvo, detenciones frente a abatimientos, alerta, salud perdida y proporcionalidad.

## 12. Modo Historia (primera versión)

Prólogo en Ávila y tres capítulos enlazados: **Primer turno** (patrulla, 3 avisos), **La concentración** (UIP) y **Calle del Olmo** (GEO, con decisión sobre negociar primero), más un epílogo con el expediente. Las decisiones y resultados cambian los diálogos, el presupuesto de equipo del GEO (según la reputación con Mandos) y el final. Los personajes y hechos son ficticios.
