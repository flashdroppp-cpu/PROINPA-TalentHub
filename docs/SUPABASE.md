# Preparación para Supabase

El proyecto incluye un esquema inicial para preparar un entorno de integración. El servidor tiene habilitado el modo demostración. La migración no se ejecutó en un proyecto Supabase y el adaptador conectado aún debe implementarse.

## Preparar un entorno de pruebas

1. Usa un proyecto Supabase aislado y cuentas de prueba.
2. Revisa [la migración SQL](../supabase/migrations/202611280001_core.sql) antes de aplicarla en ese entorno. Crea las tablas, el bucket privado y políticas de lectura RLS. A continuación, revisa y aplica [la migración de automatización](../supabase/migrations/202611280002_automation.sql), que permite perfiles institucionales sin cuenta activa y agrega la cola, fuentes y revisión. Aplica el orden por número de migración. Las tablas quedan sin permisos de mutación para los clientes. Para producción, configura la programación externa, almacenamiento privado, permisos de escritura transaccionales y recuperación de trabajos interrumpidos.
3. Crea cuentas ficticias en Supabase Auth y vincula los UUID a `public.users` y `public.profiles` mediante un flujo administrativo. Para una comprobación de permisos, utiliza un token de cada cuenta y uno de una cuenta sin rol.
4. Reserva `SUPABASE_URL` y `SUPABASE_PUBLISHABLE_KEY` para la futura conexión. Configurar estas variables por sí solo no activa el modo conectado. Conserva cualquier clave administrativa exclusivamente en un almacén de secretos del servidor.
5. Añade el adaptador de Auth y las mutaciones transaccionales de perfiles, credenciales y equipos. Las revisiones deben bloquear la fila, comprobar rol y propietario, actualizar estado, añadir evento y notificar en una misma transacción. Repite el flujo de integración usando identidades reales de prueba.

Referencias oficiales para validar políticas por fila y acceso al bucket privado. [RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) · [Storage](https://supabase.com/docs/guides/storage/security/access-control)

## Despliegue

Para desarrollo y demostración, ejecuta el servidor en la interfaz local. Para Vercel queda pendiente adaptar las rutas HTTP al runtime del alojamiento y conectar las escrituras a PostgreSQL y los documentos a Supabase Storage. El archivo JSON de la demo depende de un disco local persistente y existe una sola instancia de escritura. Antes de desplegar, prueba sesiones, recuperación de acceso, URLs de Storage de duración limitada, exportaciones y políticas de rol con dos usuarios por rol.

Antes de utilizar datos reales, define las reglas de visibilidad institucional, retención, eliminación y trazabilidad. Configura respaldo de base de datos y del bucket, cifrado y un ensayo de restauración. Revisa el tratamiento de datos personales con el equipo institucional y asesoría legal. Conserva ORCID y cualquier proveedor de extracción de CV desactivados hasta revisar los permisos y el tratamiento de datos.