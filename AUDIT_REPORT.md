# Informe de entrega · Actualización integral

## Implementado y verificado

- Taxonomía institucional jerárquica, aliases ES/EN, relaciones diferenciadas, fusiones con historial y búsqueda explicada. Directorio, Mapa Vivo, recomendaciones e importación reutilizan el perfil existente.
- Integración REST real con AGROVOC. Se ejecutaron las nueve búsquedas solicitadas y una adicional por Edafología. Nueve consultas devolvieron resultados que corresponden a ocho conceptos distintos. Hongos y Fungi comparten un identificador. El conector Node se comprobó en vivo con Hongos y devolvió seis etiquetas preferidas y doce relaciones inferiores. [Detalle y atribución](docs/agrovoc-integration.md)
- Controles de tipo, integridad, tamaño y deduplicación antes de incorporar registros. El panel de Recursos Humanos conserva estados de lotes, incluidos rechazos y revisión pendiente.
- Vencimientos independientes de la verificación, regla ETS, historial de reglas, historial de renovación y recordatorios deduplicados. Las certificaciones vencidas quedan fuera de requisitos que exigen vigencia.
- Privacidad por rol, proyecciones reducidas, enlaces temporales de evidencia, solicitudes de ficha resumida, revocación y auditoría. Recursos Humanos gestiona desvinculación y reingreso. El mapa histórico conserva las participaciones.
- Matriz documental de convocatorias, edición en borrador, versiones, duplicación y descargas DOCX/PDF. La portada y los datos del perfil se mantienen como fuente de hechos.
- El motor local permite demostrar todas estas funciones con identidades ficticias. La sesión y los roles son simulados. AutoDiscovery científico ficticio sigue identificado como tal.

## Reutilizado y mejorado

Se conservaron perfiles, directorio, proyectos, equipos, reportes, comprobación de evidencias, importaciones, AutoDiscovery, AutoSync y el esquema general móvil. Se corrigieron proyecciones heredadas que entregaban a Coordinación registros de capacitación, historial de cargos y acceso a reportes del expediente. Las primeras pruebas de regresión reflejaban ese acceso anterior y se actualizaron para comprobar su denegación. Se corrigió también un caso de prueba de PDF escaneado cuyo índice de referencias no era válido tras modificar los bytes.

## Evidencia de verificación

- 21 pruebas automatizadas en Node, con pruebas HTTP para regresiones y permisos. Se comprobaron expedientes privados, solicitudes y revocación, revocación de sesión, exclusión de inactivos, reingreso, CV separado y estructura WordprocessingML.
- Navegador local: acceso y mapa por macroáreas, matriz, guardado y descarga DOCX. Navegación y ancho de contenido verificados a 390 px, sin errores de consola observados en ese recorrido.
- Conjunto de pruebas de documentos: válido, corrupto, vacío, desajuste de tipo, PDF con imagen, cifrado detectado, contenido activo, tamaño e integridad. Las pruebas no constituyen certificación de seguridad ni sustituyen revisión de muestras reales.
- Se midió una mediana de 27,8 ms para la búsqueda y 36,2 ms para el mapa en una muestra local sintética de 300 perfiles. [Método y límites](docs/performance-optimization.md)

## Pendientes y dependencias

- PostgreSQL conectado, ejecución de la migración con Supabase y matriz de permisos en RLS con credenciales reales. No se dispuso de una instancia PostgreSQL/Supabase configurada.
- Modelo de embeddings multilingües y pgvector, conectores ESCO y FORD, y mapeo de OpenAlex Topics por identificador. La búsqueda implementada es determinista, con diccionarios y relaciones.
- OCR, un escáner de malware y extracción contextual con IA. Validación estructural y clasificación parcial operan sin esas dependencias. Faltan optimización de imágenes, cargas reanudables y colas separadas para lotes grandes.
- Edición visual de fidelidad Word, lectura de plantillas externas, paquetes colectivos y apertura comprobada en Word de escritorio. El DOCX se verificó por su estructura y descarga.
- Pendientes previos de autenticación conectada y servicios externos. La verificación se realizó sin expedientes personales reales.

## Archivos

Se añadieron `integral/{agrovoc,credentials,cv,documents,taxonomy}.mjs`, la caché real de AGROVOC, pruebas de la actualización, la migración SQL 003 y la documentación especializada. Se actualizaron `server.mjs`, `domain.mjs`, `automation/engine.mjs`, `automation/files.mjs`, `public/app.mjs`, las pruebas HTTP y las guías README, AGENTS, DEMO y TAREAS.

## Siguiente fase

Validar la migración y el aislamiento por roles con un entorno Supabase de pruebas. Integrar un trabajador aislado para OCR y análisis de malware. Medir conectividad y memoria con cargas realistas. Probar plantillas y archivos generados en Word antes de entregar CV institucionales.

## Documentación

[Taxonomía](docs/taxonomy-architecture.md) · [Clasificación](docs/semantic-classification.md) · [Fuentes](docs/taxonomy-sources.md) · [AGROVOC](docs/agrovoc-integration.md) · [Documentos](docs/document-validation.md) · [Vigencia](docs/credential-expiration.md) · [Privacidad](docs/privacy-and-permissions.md) · [Ciclo laboral](docs/employee-lifecycle.md) · [Generación de CV](docs/intelligent-cv-generation.md) · [Edición y exportación](docs/cv-editor-and-export.md) · [Rendimiento](docs/performance-optimization.md)