# Refuerzo de canales y pruebas en Go

Recurso didáctico interactivo para la asignatura **Programación Orientada a Objetos (IFT 365)** de la Universidad
Internacional del Ecuador. Refuerza la semana 14 del sílabo (goroutines y canales, y pruebas automáticas) mediante un
juego de puerto abierto, *Puerto Gopher*, en el que cada misión es un reto de lógica con código de Go.

**Acceso:** https://mariadsalazar.github.io/refuerzo-canales-testing-go/

## Objetivos de aprendizaje

Al completar la actividad, el estudiante habrá reforzado su capacidad para:

1. Seguir en el tiempo el envío y la recepción por un canal sin búfer.
2. Reconocer cuándo un programa se bloquea (deadlock) por un canal que nadie atiende.
3. Anticipar el efecto de la capacidad de un canal con búfer y ubicar correctamente `close`.
4. Usar `select` con un tiempo límite y decidir dónde se crea el reloj.
5. Leer la salida de `go test` y predecir qué caso de una prueba falla y por qué.
6. Completar una tabla de casos y escribir el código que hace pasar una prueba escrita primero.

## Contenidos

| Capítulo | Tema | Misiones | Razonamiento |
|---|---|---|---|
| 1 | Canal sin búfer | 2 | Cálculo de tiempos; orden de la salida hasta el bloqueo |
| 2 | Búfer, `close` y `range` | 2 | Cálculo de tiempos con capacidad; ubicación de `close` |
| 3 | `select` y tiempo límite | 2 | Orden de la salida; ubicación del reloj |
| 4 | `go test` | 2 | Resultado de cada caso; mensaje de la falla |
| 5 | Casos en tabla y prueba primero | 2 | Caso que descubre un error; código que hace pasar la prueba |

Las misiones se verificaron con Go 1.27, con `go run` o con `go test -v`. En los retos de armar y colocar se ejecutaron
todas las combinaciones posibles: solo una produce la salida indicada como meta.

## Dinámica de la actividad

- El estudiante recorre el puerto en un camión con las flechas o las teclas W, A, S y D; en dispositivos móviles,
  con una palanca en pantalla. Al elegir una misión de la lista, el camión llega por sí solo.
- Cada misión presenta una situación, un programa y un reto: seguir, calcular, ordenar o colocar.
- En los retos con programa, una consola integrada lo ejecuta con Go (`go run` o `go test -v`).
- Una respuesta incorrecta muestra una pista; la misión cambia de lugar y se puede volver a intentar.
- Al finalizar las diez misiones se generan un informe de desempeño por tema y un certificado de finalización con
  el nombre del estudiante.

## Evidencia para el docente

El estudiante entrega en Canvas el certificado en formato PNG. El certificado registra las misiones resueltas al
primer intento, el desempeño por tema, la fecha y un código de verificación.

## Privacidad y seguridad

- La aplicación solo solicita nombre y apellido. El progreso se almacena en el navegador del propio dispositivo
  (`localStorage`) y no se envía a ningún servidor.
- Al ejecutar un programa, únicamente su código se envía al servicio público Go Playground (go.dev) para compilarlo
  y ejecutarlo. Sin conexión, la consola muestra la salida registrada al preparar el juego.
- Las respuestas correctas no se publican en el código: se conserva su huella SHA-256, y las explicaciones se
  almacenan cifradas con AES-GCM mediante la API Web Crypto del navegador.
- La página aplica una política de seguridad de contenido (CSP) restrictiva y no envía información de referencia
  (`referrer`) a sitios externos.

## Requisitos técnicos

Navegador web actualizado (Chrome, Edge, Firefox o Safari), en computador o dispositivo móvil, con JavaScript
habilitado y conexión a internet para la consola de Go. No requiere instalación ni registro.

## Ejecución local

Se trata de un sitio estático sin dependencias. Desde la carpeta del repositorio:

```
python -m http.server 8000
```

Luego se abre `http://localhost:8000` en el navegador.

## Estructura del repositorio

| Archivo | Contenido |
|---|---|
| `index.html` | Página principal |
| `app.js` | Misiones, consola, informe y certificado |
| `puerto.js` | Puerto, camión, tráfico y minimapa |
| `datos.js` | Misiones con respuestas protegidas |
| `cifra.js` | Verificación de respuestas y descifrado de explicaciones |
| `arte.js` | Ilustraciones vectoriales |
| `puerto.css` | Estilos de la interfaz |

## Referencias

- Arizona State University. (2023). *IFT 365: Applied Programming Languages*. Unit 13: Goroutines and channels;
  Unit 14: Automated testing.
- McGavren, J. (2020). *Head First Go*. O'Reilly Media.
- The Go Authors. (s. f.). *Package testing* y *The Go Programming Language Specification: Channel types, Select
  statements*. https://go.dev
