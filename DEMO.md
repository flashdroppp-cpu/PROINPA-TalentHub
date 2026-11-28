# Demostración integral

1. En Recursos Humanos abre **Taxonomía**, busca «Fungi» y compara Hongos y Micología. Revisa la URI oficial y sus relaciones en la sección AGROVOC.
2. En el directorio busca «papa y control biológico». Abre el Mapa Vivo e inspecciona Protección vegetal → Fitopatología. Usa **Ver historial de capacidades** para contrastar perfiles archivados.
3. Como titular, registra una credencial ficticia de TOEFL iBT con fecha de examen pasada y revisa el estado de vigencia. En **CV para convocatorias**, analiza el texto de ejemplo, revisa qué requisitos tienen evidencia, añade una sección, guarda y descarga DOCX y PDF.
4. Como Coordinación solicita una ficha para un perfil; apruébala y revócala con Recursos Humanos en **Accesos y documentos**. Comprueba que el acceso de Coordinación cambia y que el expediente permanece privado.
5. Con Recursos Humanos, desvincula un perfil ficticio, verifica su exclusión del mapa activo y comprueba que sus participaciones históricas siguen disponibles. Reactívalo con una justificación de reingreso.

## Demostración de AutoDiscovery y AutoSync

Ejecuta `node server.mjs` en una carpeta de datos nueva y abre [TalentHub local](http://127.0.0.1:3000). La muestra está en [demo/automation](demo/automation). Cada archivo se identifica como ficticio en la demostración.

1. Accede como **Recursos humanos** y abre **Automatización → Importar trabajadores**. Carga [trabajadores-ficticios.xlsx](demo/automation/trabajadores-ficticios.xlsx). Comprueba el mapeo y confirma los diez perfiles. Hay dos Ana Ventor Luz con códigos diferentes.
2. La fila de AutoSync muestra las búsquedas. En el historial aparecen obras científicas ficticias, sus fuentes y duplicados detectados. Las propuestas de ORCID quedan en la bandeja. Se procesa una tarea a la vez.
3. En **Importar documentos**, carga [cv-celina.docx](demo/automation/cv-celina.docx) y [certificado-homonimia.pdf](demo/automation/certificado-homonimia.pdf). El CV incorpora tres registros a Celina sin formularios individuales. El certificado queda en revisión por homonimia.
4. Abre **Bandeja de revisión**, elige el certificado y revisa el original. Selecciona el perfil con código **DEMO-2** y registra el motivo ficticio «Asistencia confirmada en el registro del curso». El estado de la credencial es declarado. Opcionalmente, carga [cv-conflicto.txt](demo/automation/cv-conflicto.txt) para mostrar el bloqueo por nombre y código contradictorios.
5. En la tarjeta LinkedIn, elige **Importar exportación**, selecciona a **Celina Risco Sur** y utiliza [linkedin-exportacion-ficticia.zip](demo/automation/linkedin-exportacion-ficticia.zip). Marca la autorización ficticia. Repite la carga para mostrar que se detecta el mismo contenido sin duplicarlo.
6. Cambia a **Coordinación**, filtra por Celina y consulta la procedencia de Control biológico. Explora esa competencia en el **Mapa de capacidades**. En **Conformación de equipos**, carga el caso de papa y comprueba que Celina aparece entre candidatos con coincidencias.
7. Vuelve a **Recursos humanos → Reportes → Reporte institucional** y descarga el PDF. Muestra los perfiles creados, la actividad de automatización y el resultado institucional.

Para demostrar la ingestión por acontecimientos, utiliza [asistentes-ficticios.csv](demo/automation/asistentes-ficticios.csv) desde la tarjeta Capacitaciones. La fila sin código de Ana queda pendiente; las filas identificadas se incorporan. También puedes vincular un profesional a un proyecto o registrar un cambio de cargo desde la tarjeta Planilla.