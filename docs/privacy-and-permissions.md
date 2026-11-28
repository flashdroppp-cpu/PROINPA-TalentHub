# Privacidad y permisos

| Rol demo | Alcance |
| --- | --- |
| Titular | Expediente propio, evidencias, versiones de CV y decisiones sobre solicitudes propias. |
| Recursos Humanos | Expedientes, revisión documental, vencimientos, acceso privado y estados laborales. |
| Coordinación | Proyección institucional, formación y experiencia reducidas, candidaturas y cumplimiento. Acceso temporal a ficha resumida cuando se aprueba. |
| Administración técnica | Catálogo, límites técnicos y auditoría general minimizada. La API de expedientes, evidencias y automatización privada requiere otro rol autorizado. |

Las descargas de evidencia requieren sesión y autorización para ese perfil. La interfaz obtiene un enlace de un solo uso, de dos minutos y vinculado con sesión, perfil y documento. La ruta de descarga directa autenticada se mantiene para el titular y Recursos Humanos. Se auditan descargas y exportaciones. La autorización de ficha resumida caduca a las 24 horas y puede revocarse antes. La ficha aprobada excluye el expediente y los adjuntos. Las inferencias se calculan con las vistas permitidas para cada usuario.

Esta separación en la aplicación no limita por sí misma a quien administra el sistema operativo o puede abrir el JSON o los respaldos. Para datos reales se requieren identidad autenticada, RLS y políticas de Storage desplegadas y probadas, cifrado, alcance de RR. HH. por expediente y separación de funciones de infraestructura. La migración 003 endurece políticas de lectura; no se aplicó en un proyecto Supabase.