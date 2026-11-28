# Seguimiento

- [x] Fase 1 local · navegación, perfiles, formularios, directorio, datos y persistencia.
- [x] Fase 2 local · roles simulados, evidencias, revisión, notificaciones, dashboard, completitud, proyectos e historial.
- [x] Fase 3 local · mapa, propuestas, cobertura y reportes PDF.
- [x] Fase 4 parcial · ORCID manual con dígito de control, Crossref opcional, preparación SQL para Supabase.
- [ ] Modo conectado · Auth real e invitaciones, recuperación de acceso, mutaciones transaccionales, Storage y auditoría conectados, gestión de usuarios y roles, pruebas de RLS y despliegue.
- [ ] ORCID OAuth, importación de publicaciones ORCID, CV asistido por IA, búsqueda semántica y programación automática de recordatorios.

## Actualización estratégica

- [x] Importación masiva con XLSX, CSV y JSON, correspondencia de columnas y creación sin cuenta.
- [x] Importación profesional de LinkedIn y documentación textual, deduplicación y bandeja de excepciones.
- [x] Descubrimiento científico ficticio, cola, reintentos, historial y adaptadores ORCID, OpenAlex y Crossref opcionales.
- [x] Cambios institucionales de proyectos y cargos, carga de asistencia, centro y carpeta local autorizada.
- [ ] OCR y extracción de CV libres mediante IA autorizada, OAuth ORCID, recepción real de correo y WhatsApp, voz, carpetas cloud y búsqueda web autorizada.
- [ ] Operación conectada en Supabase con verificación de migraciones y revocación OAuth, medidas de retención, cifrado, control de acceso real y despliegue.

## Actualización integral

- [x] Búsqueda con taxonomía, evidencia, mapa jerárquico y caché AGROVOC recuperada en vivo.
- [x] Validación previa de archivos, perfiles activos e históricos, proyecciones por rol y solicitudes temporales.
- [x] Vigencia independiente, recordatorios y matriz de CV con editor básico, versiones y exportación DOCX/PDF.
- [ ] OCR y malware, embeddings con pgvector, reindexación en PostgreSQL, cargas reanudables, plantillas Word externas y paquetes de equipo.

## Límites conocidos

La demostración permite asumir cualquier rol ficticio. Cada rol institucional tiene una cuenta de ejemplo y Profesional abre el perfil de Valeria. El archivo JSON y su carpeta son adecuados para un proceso local con una sola instancia. Los documentos se guardan dentro de ese archivo y el tamaño de almacenamiento no está diseñado para crecer a escala institucional.

La búsqueda y los reportes usan registros simulados. Los filtros de directorio se ejecutan en el servidor, mientras que el mapa y los indicadores se calculan a partir de los perfiles cargados. La gestión documental es por credencial. Para retirar una evidencia en la demo, elimina la credencial vinculada o reemplaza el archivo.

La edición del DOI conserva una sola copia por DOI en cada perfil local. AutoDiscovery enlaza los DOI importados a una obra local compartida. El esquema conectado incluye una publicación compartida con restricción global de DOI. Los perfiles heredados se vinculan al catálogo conforme se procesan sus publicaciones. La relación de una especialidad con áreas, cultivos y publicaciones en el mapa se deriva de los perfiles relacionados.

El generador PDF local usa Helvetica y codificación WinAnsi, apropiada para el texto latino de la demostración. El modo conectado, la recuperación de contraseña y la administración real de cuentas requieren completar la fase de Supabase.