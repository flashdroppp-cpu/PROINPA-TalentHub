# Arquitectura de automatización

PROINPA AutoDiscovery recibe fuentes autorizadas y produce propuestas normalizadas. AutoSync programa trabajos con una sola ejecución activa en el servidor local. Talent Intelligence consume la misma trayectoria que el directorio, el mapa, los equipos y el PDF institucional.

```mermaid
flowchart LR
 L[Planilla, exportación o documento] --> N[Validación y normalización]
 A[ORCID, OpenAlex y Crossref] --> N
 P[Eventos institucionales] --> H[Perfil y trayectoria]
 S[AutoSync] --> A
 S --> C[Carpeta local autorizada]
 C --> N
 N --> I[Resolución de identidad y duplicados]
 I -->|Atribución sustentada| H
 I -->|Excepción| R[Bandeja de revisión]
 R -->|Decisión autorizada| H
 H --> T[Directorio, mapa, equipos, CV y reportes]
```

`automation/files.mjs` procesa CSV, JSON, primera hoja XLSX, DOCX y texto PDF compatible. `automation/engine.mjs` normaliza, detecta duplicados, guarda evidencias, publica cambios y registra ejecuciones. `automation/science.mjs` encapsula búsquedas públicas y complementación por DOI. `automation/folder.mjs` detecta cambios de archivos dentro de una carpeta local configurada por el operador. La capa web reutiliza el archivo JSON y las reglas de autorización existentes.

La cola persiste en el mismo archivo local que perfiles y revisiones. Las llamadas científicas y la lectura de carpeta ocurren fuera de la petición HTTP. El proceso comprueba tareas cada 1,2 s, calcula vencimientos con un intervalo inicial de siete días para fuentes científicas e inspecciona la carpeta local cada 24 horas si está configurada. Admite pausa global, cancelación en cola y hasta tres intentos con espera creciente tras fallos. Tras reinicio recupera trabajos interrumpidos. La cancelación de un trabajo activo se limita a descartar resultados si se revoca la autorización del perfil. Las cargas manuales acotan tamaño y cantidad para procesarse en una petición.

La aprobación de una excepción agrega procedencia y estado de identidad. El estado de credencial se mantiene declarado. Un documento en revisión permanece restringido a los roles institucionales autorizados. Los registros coincidentes conservan las referencias de cada fuente; el DOI normalizado apunta a una entidad bibliográfica compartida.

## Esquema para modo conectado

```mermaid
erDiagram
 DATA_SOURCES ||--o{ SOURCE_CONNECTIONS : habilita
 SOURCE_CONNECTIONS ||--o{ CONSENT_RECORDS : registra
 PROFILES ||--o{ SOURCE_CONNECTIONS : vincula
 PROFILES ||--o| INSTITUTIONAL_PROFILE_IDENTIFIERS : identifica
 DATA_SOURCES ||--o{ SYNC_JOBS : programa
 SYNC_JOBS ||--o{ SYNC_RUNS : ejecuta
 SYNC_RUNS ||--o{ PROCESSING_ERRORS : registra
 SYNC_RUNS ||--o{ DOCUMENT_IMPORTS : recibe
 SYNC_RUNS ||--o{ IMPORTED_RECORDS : encuentra
 DOCUMENT_IMPORTS ||--o{ IMPORTED_RECORDS : sustenta
 IMPORTED_RECORDS ||--o{ IDENTITY_CANDIDATES : propone
 IMPORTED_RECORDS ||--o{ REVIEW_QUEUE : requiere
 IMPORTED_RECORDS ||--o{ RECORD_SOURCES : aporta
 CREDENTIALS ||--o{ RECORD_SOURCES : conserva
 PUBLICATIONS ||--o{ RECORD_SOURCES : conserva
 PROFILES ||--o{ INSTITUTIONAL_EVENTS : actualiza
 DATA_SOURCES ||--o| AUTOMATION_SETTINGS : configura
```

La migración [202611280002_automation.sql](../supabase/migrations/202611280002_automation.sql) agrega entidades y políticas RLS de lectura. Sigue pendiente aplicar y verificar ambas migraciones en un proyecto de pruebas, añadir mutaciones con transacciones y desplegar un worker con arrendamiento de trabajos. El proceso local requiere un único servidor activo y disco persistente. Para Vercel se necesita sacar la cola y sus archivos del proceso web; una opción a verificar es PostgreSQL con reclamación transaccional de trabajos y un disparador cron.