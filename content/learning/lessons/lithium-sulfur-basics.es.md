---
title: "El azufre en camino a Li₂S"
summary: "Sigue un cátodo de azufre durante una descarga: los anillos de azufre se vuelven cadenas disueltas, luego Li₂S sólido, y algunas cadenas escapan al ánodo."
objectives:
  - Describir la escalera de polisulfuros de S₈ a Li₂S.
  - Explicar por qué una descarga de litio-azufre muestra dos mesetas de voltaje.
  - Explicar el efecto lanzadera y por qué importan las pérdidas pequeñas en cada ciclo.
assumptions:
  - La animación y su curva de voltaje son ilustrativas.
  - El modelo de pérdida quita la misma fracción del azufre en cada ciclo.
---

## Concept

El azufre es barato y ligero, y cada átomo de azufre puede tomar dos electrones. Eso lo vuelve un cátodo muy atractivo. El problema es que el azufre no llega a su producto final, Li₂S, en un solo paso. Baja por una **escalera de polisulfuros de litio**, Li₂Sₓ, y los peldaños intermedios se disuelven en el electrolito.

Observa una descarga:

{{widget:polysulfide-ladder}}

- Arriba, el peldaño resaltado muestra en qué punto de la escalera va el azufre.
- Las **cadenas amarillas** que salen del cátodo son polisulfuros disueltos. Aparecen durante la primera meseta, la de voltaje más alto.
- Los **cuadros sobre el cátodo** son Li₂S sólido. Se forman durante la segunda meseta, la de voltaje más bajo.
- Con la casilla marcada, algunas cadenas cruzan hasta el ánodo de litio y reaccionan ahí. Su azufre se pierde y la descarga termina antes.

## Theory

**La escalera.** Pasar de S₈ a Li₂Sₓ requiere 2 electrones por cada x átomos de azufre. Las cadenas largas (x = 8, 6, 4) necesitan pocos electrones por azufre; los últimos pasos, a Li₂S₂ y Li₂S, necesitan muchos. Solo una cuarta parte de la capacidad total sale de formar las cadenas largas.

**Dos mesetas.** La meseta superior, cerca de 2.3–2.4 V, convierte el azufre en cadenas largas solubles. La meseta inferior, cerca de 2.1 V, las convierte en Li₂S₂ y Li₂S insolubles, que deben encontrar dónde crecer en el cátodo. Eso es tres cuartas partes de la capacidad.

**La lanzadera.** Las cadenas disueltas pueden difundirse a través del separador hasta el ánodo de litio. Ahí se reducen, y algunas cadenas más cortas pueden regresar y oxidarse de nuevo. Esto desperdicia carga, corroe el ánodo y le quita azufre al cátodo.

**Las pérdidas pequeñas se acumulan.** Perder aunque sea una fracción de un por ciento del azufre en cada ciclo se compone a lo largo de cientos de ciclos. Por eso tanta investigación busca anfitriones que retengan las cadenas, electrolitos que disuelvan menos y cátodos como el poliacrilonitrilo sulfurado (SPAN), en los que el azufre queda unido a un polímero.

## Code

El programa cuenta electrones por azufre a lo largo de la escalera y calcula cuánta capacidad queda después de muchos ciclos con una pérdida constante por ciclo. Los comentarios del código están en inglés.

{{example:shuttle_fade.py}}

## Example

```text
all sulfur as Li2S8: 0.25 e per S,    209 mAh/g
all sulfur as Li2S6: 0.33 e per S,    279 mAh/g
all sulfur as Li2S4: 0.50 e per S,    418 mAh/g
all sulfur as Li2S2: 1.00 e per S,    836 mAh/g
all sulfur as Li2S: 2.00 e per S,   1672 mAh/g
losing 0.1% per cycle: 90% left after 100 cycles, 61% after 500
losing 0.5% per cycle: 61% left after 100 cycles, 8% after 500
losing 1.0% per cycle: 37% left after 100 cycles, 1% after 500
```

La escalera completa da 1672 mAh por gramo de azufre, pero solo 418 salen de las cadenas solubles. Una pérdida de medio por ciento por ciclo suena pequeña; después de 500 ciclos deja menos de una décima parte de la capacidad.

Pruébalo: ¿qué pérdida por ciclo conserva el 80 % de la capacidad después de 500 ciclos?
