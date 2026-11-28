# Arquitectura de taxonomía

La capa `integral/taxonomy.mjs` combina macroáreas, especialidades y competencias específicas. Los conceptos admiten múltiples superiores. Fitopatología pertenece a Protección vegetal y Ciencias agrícolas. Las relaciones de equivalencia, jerarquía y asociación se conservan por separado. Las fusiones mantienen las etiquetas originales como sinónimos, redirigen relaciones y requisitos de equipos, y pueden consultarse en el historial. La aplicación local conserva texto de origen.

```mermaid
flowchart LR
 R[Trayectoria y documentos] --> C[Clasificación]
 F[AGROVOC oficial] --> K[Caché de conceptos]
 K --> T[Taxonomía institucional]
 T --> C
 C --> B[Directorio y mapa]
 C --> E[Equipos y currículums]
 A[Autorización por perfil] --> B
 A --> E
```

La migración 003 enlaza `taxonomy_concepts`, `taxonomy_aliases`, `taxonomy_relations` y `taxonomy_external_mappings` con el catálogo existente `skills`. Los resultados de clasificación se relacionan con `credentials`. El esquema SQL está incluido para revisión y requiere un adaptador conectado para aplicar los cambios de la aplicación a PostgreSQL.