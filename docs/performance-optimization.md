# Rendimiento observado

Mediciones locales del 28 de noviembre de 2026, con Node.js 24, datos ficticios, una ejecución de calentamiento y mediana de cinco repeticiones por caso. Las 300 filas se construyeron repitiendo la semilla con IDs distintos. Este ensayo mide el motor local sin red ni renderizado.

| Operación | 30 perfiles | 300 perfiles |
| --- | ---: | ---: |
| Consulta «Papa y control biológico» | 4,4 ms | 27,8 ms |
| Conteo jerárquico | 4,9 ms | 36,2 ms |
| Validación del DOCX pequeño de demo | 0,1 ms | 0,1 ms |

Antes de indexar aliases y conceptos por consulta, el caso de 300 perfiles tomó 356,8 ms en búsqueda y 372,9 ms en el mapa. En una pasada de navegador, el inicio desde el clic de acceso tomó 349 ms y el acceso al mapa móvil tomó 161 ms. A 390 px la zona de contenido medida fue de 375 px. Son observaciones locales, no objetivos de servicio.

Los resultados del directorio se paginan. El árbol de capacidades muestra una rama por vez y el editor se construye al entrar en su pantalla. La conectividad rural y las cargas concurrentes grandes no se midieron. Para producción quedan pendientes carga por flujo, almacenamiento privado fuera del JSON, procesamiento asíncrono de lotes grandes y medición de memoria por carga.