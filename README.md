# PROINPA TalentHub

Aplicación web local para descubrir, incorporar y mantener trayectorias profesionales, revisar excepciones, explorar capacidades y preparar equipos de investigación. La identidad visual es provisional. Las cuentas y los registros son ficticios.

**Demo en línea:** https://flashdroppp-cpu.github.io/PROINPA-TalentHub/ (versión web, datos ficticios; se reinicia al recargar)

## Ejecutar la demostración

1. Abre una terminal en la carpeta del proyecto. Necesitas Node.js 22 o posterior.
2. Ejecuta:
   ```sh
   node server.mjs
   ```
3. Abre [TalentHub local](http://127.0.0.1:3000) y elige Profesional, Recursos humanos, Coordinación o Administración.

El proyecto usa JavaScript, HTML, CSS y Node.js sin dependencias de terceros. El servidor escucha en la interfaz local y guarda los cambios en `.data/demo.json`. Para una demostración separada, define `TALENT_DATA_DIR` con una carpeta nueva. La sesión de demostración se reinicia al detener el servidor. Las cuentas simuladas se pueden cambiar desde el menú superior.

Para cambiar el puerto o activar Crossref, copia `.env.example` a `.env`, edita las variables y ejecuta `node --env-file=.env server.mjs`. La consulta opcional transmite el DOI y, si se configura, el correo de contacto institucional. El usuario revisa los campos recuperados antes de guardar. El registro manual está disponible siempre. [Documentación REST de Crossref](https://www.crossref.org/documentation/retrieve-metadata/rest-api/)

## Actualización integral

**Taxonomía** organiza competencias y recupera términos oficiales de AGROVOC. El directorio explica coincidencias y el mapa permite explorar macroáreas actuales e históricas. **Accesos y documentos** reúne solicitudes temporales, estados laborales, validaciones documentales y vencimientos. **CV para convocatorias** genera una matriz de evidencia y un borrador con versiones exportables en DOCX o PDF.

Consulta [el informe de entrega](AUDIT_REPORT.md) para ver pruebas, limitaciones y cambios. La demostración utiliza sesiones ficticias y los cambios se guardan en el estado local.

## AutoDiscovery y AutoSync

Desde **Recursos humanos → Automatización**, importa planillas XLSX, CSV o JSON con vista previa, exportaciones profesionales de LinkedIn y documentación institucional. Los nuevos perfiles disparan búsquedas científicas ficticias en segundo plano y conservan procedencia, evidencias y estados de identidad. El mapa y los equipos se actualizan a partir de los registros incorporados. La bandeja recibe conflictos, duplicados potenciales y datos sin propietario confirmado.

La demostración local funciona sin claves. Si una prueba autorizada necesita APIs científicas, revisa `.env.example` y [el catálogo de fuentes](docs/data-sources.md). `TALENT_DOCUMENT_FOLDER` admite una ruta absoluta a una carpeta local de prueba. Las migraciones SQL preparan el esquema conectado, cuyo adaptador y despliegue quedan pendientes.

## Funcionalidades

- Panel personal e institucional con indicadores calculados a partir de los registros.
- Perfil editable, historial cronológico, completitud ponderada, categorías no aplicables y confirmación de vigencia.
- Directorio con filtros combinados, tarjetas, tabla, ordenamiento y paginación.
- Evidencias de hasta 5 MB en PDF, PNG o JPEG, revisión por Recursos humanos, observaciones, historial y notificaciones.
- Proyectos institucionales compartidos, vínculos a participantes y catálogo con solicitudes de competencias.
- Mapa de capacidades con vista por competencia, relaciones desplegables, cobertura y alertas de posible dependencia.
- Propuestas de equipo, requisitos y recomendaciones explicables, selección humana y cobertura registrada y verificada.
- Descargas PDF de CV, ficha, convocatoria, equipo e indicadores. Directorio en CSV.
- ORCID manual con validación de formato y dígito de control.

## Pruebas

```sh
node --check server.mjs
node --check public/app.mjs
node --test
```

Las pruebas de integración levantan un servidor efímero en la interfaz local y usan una carpeta temporal desechable. Verifican el flujo del jurado, el control de acceso, los cambios de estado, el contenido PDF y la persistencia tras el reinicio.

## Documentación del proyecto

- [Guion de 5 minutos](DEMO.md)
- [Arquitectura, modelo de datos y roles](docs/ARQUITECTURA.md)
- [Preparación para Supabase y despliegue](docs/SUPABASE.md)
- [Estado de las fases y limitaciones](TAREAS.md)
- [Instrucciones para futuras sesiones](AGENTS.md)
- [Arquitectura AutoDiscovery y AutoSync](docs/automation-architecture.md)
- [Investigación y alternativa para LinkedIn](docs/linkedin-integration.md)
- [Catálogo de fuentes y permisos](docs/data-sources.md)
- [Resolución de identidades](docs/identity-resolution.md)
- [Privacidad y gobierno de datos](docs/privacy-and-security.md)
- [Costes y medición](docs/automation-costs.md)