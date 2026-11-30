# GDD · «Servicio 091» (título provisional)

Juego de simulación táctica en 2D cenital con estética *blueprint* (plano técnico), protagonizado por la Policía Nacional de España. Proyecto personal para desarrollar y aprender.

## 1. Decisiones cerradas (entrevista)

| Tema | Decisión |
|---|---|
| Plataforma | Navegador (HTML5 + JS + Canvas), PC y móvil/táctil |
| Alcance | Juego completo con **Modo Historia** y **Modo Libre** (mundo abierto) |
| Vista | 2D cenital (top-down) |
| Estilo | Minimalista tipo plano técnico / blueprint |
| Arte y sonido | Todo generado por código (formas vectoriales + audio sintetizado). Cero assets externos |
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
| 2 | Modo Libre UIP: formaciones, multitud con escalada, cordones, desalojo | ⏳ |
| 3 | Modo Libre GEO: planificación, breaching, rehenes, francotirador | ⏳ |
| 4 | Modo Historia: guion, personajes, misiones encadenadas y dilemas | ⏳ |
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
  js/main.js        Bucle, avisos de Central, HUD, render y menús
  docs/GDD.md       Este documento
```
