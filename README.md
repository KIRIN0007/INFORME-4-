# Arcade de decisiones

Proyecto del Informe 4 de SENATI para PIAD-428, Artificial Intelligence with Machine Learning in Java. Reúne tres retos originales de lógica, memoria y reflejos y un laboratorio para seguir las preguntas de un árbol ID3 entrenado en Java.

- [Jugar en Render](https://arcade-informe-4.onrender.com/)
- [Cuaderno Jupyter ejecutado](analisis/Analisis%20del%20arcade.ipynb)
- [Esquemas editables de navegación e ID3](public/esquemas/arcade.drawio) y sus fuentes [flujo del arcade](public/esquemas/flujo-arcade.mmd) e [ID3](public/esquemas/proceso-id3.mmd) en Mermaid.

## Ejecutar en local

Desde la raíz del repositorio, sirve la carpeta pública por HTTP y abre [la página local](http://localhost:8000).

```sh
python -m http.server 8000 --directory public
```

El arcade tiene controles por teclado y táctiles. El botón de la barra superior pausa o reanuda el fondo dinámico. Las marcas y la preferencia de movimiento se guardan en el navegador.

## Entrenar y revisar

Con Java 17 o superior, edita los perfiles ficticios en [perfiles.csv](java/perfiles.csv) y ejecuta desde la raíz:

```sh
java java/ArbolPerfiles.java
```

Se vuelve a generar `public/data/modelo.json` y la consola muestra los recorridos en preorden y postorden. Instala JupyterLab junto con un kernel de Python para ejecutar el cuaderno. Su análisis usa la biblioteca estándar de Python.

ID3 selecciona el atributo de mayor ganancia. La evaluación estratificada de los 36 casos ficticios, con 23 de entrenamiento y 13 de prueba, obtuvo 4 aciertos de 13 tanto para ID3 como para la clase mayoritaria. El cuaderno registra las predicciones y explica por qué este resultado no permite extrapolar a jugadores reales.

## Malla aplicada

| Semana | Malla PIAD-428 | Aplicación |
| --- | --- | --- |
| 13 | HT-01 · HO-01–04 | Clasificación supervisada de perfiles y comparación conceptual con regresión y agrupamiento. |
| 14–15 | HT-02 · HO-05–08 | Estructura del árbol, recorrido recursivo, preorden, postorden y Oráculo Sí/No. |
| 16 | HT-03 · HO-09–11 | Entropía, ganancia de información, entrenamiento ID3, exportación y evaluación en Jupyter. |

Fuente curricular PIAD-428_CONTENIDO, catálogo 202310, pp. 2–3. Los videojuegos comerciales del laboratorio se enlazan a sus páginas oficiales como referencias por género. La portada original se generó con ImageGen para este proyecto.
