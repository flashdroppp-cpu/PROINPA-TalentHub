# Arquitectura y roles

## Demostración

```mermaid
flowchart LR
  UI["Navegador · interfaz en español"] --> API["HTTP Node.js · sesión demo y autorización"]
  API --> D["Reglas de dominio · filtros, completitud, cobertura"]
  API --> JSON["Persistencia local · escritura serializada"]
  API --> PDF["Exportación PDF y CSV"]
  API -. consulta opcional por DOI .-> Crossref
```

`domain.mjs` contiene reglas de experiencia, normalización, completitud, recomendación y cobertura. `server.mjs` aplica permisos y valida los cambios. `public/app.mjs` renderiza la navegación, formularios y vistas.

[Arquitectura, flujos y diagrama de datos de AutoDiscovery y AutoSync](automation-architecture.md).

## Accesos

| Acción | Profesional | RR. HH. | Coordinación | Administración |
| --- | --- | --- | --- | --- |
| Consultar directorio, mapa y proyectos | Sí | Sí | Sí | Sí |
| Modificar trayectoria y confirmar vigencia propia | Sí | | | |
| Descargar evidencia | Propia | Sí, para revisión | | |
| Revisar, verificar u observar credenciales | | Sí | | |
| Solicitar competencias | Sí | | | |
| Gestionar catálogo y solicitar actualizaciones | | Sí | | Sí |
| Crear proyectos, vincular profesionales y conformar equipos | | | Sí | Sí |
| Exportar ficha de otros profesionales | | Sí | Sí | Sí |
| Exportar reporte institucional y CSV | | Sí | | Sí |
| Consultar auditoría y cambiar intervalo de revisión manual | | | | Sí |
| Importar planillas y documentos, resolver excepciones y manejar AutoSync | | Sí | | Sí |
| Importar exportación profesional autorizada | Propia | Sí | | Sí |
| Desvincular identidad científica y suspender sincronización | Propia | Sí | | Sí |

La recomendación asigna 10 puntos por coincidencia, 3 por coincidencia verificada, hasta 15 por años registrados y 2 por proyecto relacionado hasta 5 proyectos. Se ordena primero por cantidad de requisitos sin confirmar y luego por puntuación. La cobertura se divide por el total de competencias solicitadas. Una competencia sin registros queda por confirmar.

## Modelo relacional para Supabase

```mermaid
erDiagram
  AUTH_USERS ||--o| USERS : vincula
  ROLES ||--o{ USERS : asigna
  USERS ||--o| PROFILES : posee
  DEPARTMENTS ||--o{ PROFILES : agrupa
  PROFILES ||--o{ CREDENTIALS : registra
  CREDENTIALS ||--o| EDUCATION : especializa
  CREDENTIALS ||--o| WORK_EXPERIENCE : especializa
  CREDENTIALS ||--o| PROFILE_SKILLS : especializa
  CREDENTIALS ||--o| TRAINING : especializa
  CREDENTIALS ||--o| PROFILE_PUBLICATIONS : especializa
  CREDENTIALS ||--o| PROJECT_MEMBERS : especializa
  CREDENTIALS ||--o{ DOCUMENTS : respalda
  CREDENTIALS ||--o{ CREDENTIAL_REVIEWS : conserva
  SKILL_CATEGORIES ||--o{ SKILLS : clasifica
  SKILLS ||--o{ PROFILE_SKILLS : identifica
  SKILLS ||--o{ SKILL_SYNONYMS : admite
  PROJECTS ||--o{ PROJECT_MEMBERS : vincula
  PUBLICATIONS ||--o{ PROFILE_PUBLICATIONS : vincula
  PUBLICATIONS ||--o{ PUBLICATION_AUTHORS : acredita
  PROFILES ||--o{ PROFILE_CROPS : trabaja
  CROPS ||--o{ PROFILE_CROPS : relaciona
  PROFILES ||--o{ PROFILE_LANGUAGES : declara
  LANGUAGES ||--o{ PROFILE_LANGUAGES : relaciona
  PROFILES ||--o{ EXTERNAL_IDENTIFIERS : identifica
  PROFILES ||--o{ PROFILE_REVIEWS : confirma
  USERS ||--o{ NOTIFICATIONS : recibe
  USERS ||--o{ AUDIT_LOGS : ejecuta
  USERS ||--o{ TEAM_PROPOSALS : crea
  TEAM_PROPOSALS ||--o{ TEAM_REQUIREMENTS : solicita
  SKILLS ||--o{ TEAM_REQUIREMENTS : aplica
  TEAM_PROPOSALS ||--o{ TEAM_MEMBERS : selecciona
  PROFILES ||--o{ TEAM_MEMBERS : integra
```

El subtipo de una credencial se fija mediante una clave foránea compuesta. Los documentos y las revisiones tienen una referencia estable al registro base. Proyectos, publicaciones, idiomas, cultivos y competencias se comparten mediante tablas de relación.