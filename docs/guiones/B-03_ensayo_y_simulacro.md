# B-03 — Ensayo general cronometrado y simulacro de preguntas

La sustentación individual vale 30 % y la rúbrica pide que cada integrante **explique y
justifique las decisiones**, no solo que describa lo que hizo. El ensayo sirve para que los
cuatro puedan responder sobre cualquier parte, no solo la propia.

## 1. Agenda del ensayo (≈ 45 minutos)

| Bloque | Quién | Tiempo | Material |
|--------|-------|--------|----------|
| Entorno listo: backend, frontend, pgAdmin en Neon, plan B probado | Miguel | 5 min antes | `entorno_demo/`, checklist M-10 |
| Arquitectura y modelo documental | Krystal | 3 min | Guion K-04 |
| Seguridad: hash, roles, permisos en el servidor, administradores por script | Edwar | 3 min | Guion E-04 |
| Flujo completo en la app y los tres rechazos | Balanta / Edwar | 9 min | `docs/B-06_guion_sustentacion.md`, secciones 2 y 3 |
| Administración del catálogo e informes con CSV | Balanta / Krystal | 5 min | B-06, secciones 4 y 5 |
| Concurrencia y atomicidad, demo en PASS | Miguel | 3 min + demo | Guion M-11, `pruebas_demo/` |
| Integración entre bases e índices | Balanta | 3 min | `docs/guiones/B-04_integracion_e_indices.md` |
| Simulacro de preguntas (sección 3) | Todos, preguntas cruzadas | 12 min | Este documento |
| Retroalimentación y ajustes | Todos | 5 min | Tabla de la sección 4 |

Reglas del ensayo:
- Cronómetro visible. Si un bloque pasa de su tiempo, se corta y se anota.
- Se ensaya con la misma máquina, la misma base (Neon) y el mismo adaptador de video del día real.
- En el simulacro, **la pregunta la responde alguien distinto a quien hizo esa parte**.
- Antes de empezar se recargan los datos de demo; después del ensayo, se vuelven a recargar.

## 2. Criterios de la rúbrica y qué mostrar en cada uno

| Criterio (peso) | Lo que pide el nivel 4 | Qué se muestra o se dice |
|---|---|---|
| Justificación políglota (10 %) | Uso complementario según datos, consultas y operaciones; ventajas **y limitaciones** de MongoDB | Por qué cuentas y pagos en PostgreSQL (atomicidad, restricciones) y catálogo, listas y sesiones en MongoDB (polimorfismo, lectura de una serie completa, volumen). Limitaciones: sin JOIN entre motores, sin FK hacia el catálogo, validación repartida entre `$jsonSchema` y la aplicación |
| Modelo documental (10 %) | Embebidos, referencias y crecimiento según consultas; relación con el MR | Episodios embebidos en la serie; sesiones como documentos propios porque crecen sin límite; listas referencian `contentId`; `planId` copiado en la sesión |
| BD relacional y datos (5 %) | Restricciones y catálogo de objetos; datos válidos, inválidos e históricos | Catálogo M-04; cuentas de prueba con suscripción vencida (8), sin suscripción (6), perfiles desactivados (10) |
| MongoDB (15 %) | Modelo, validaciones y operaciones; datos por tipo y actividad por perfil | Validador con `oneOf` por tipo; los tres tipos en el catálogo; "Continuar viendo" y "Mi lista" por perfil |
| Aplicación e integración (10 %) | Rechazos, dos informes con fechas y CSV, autorización con ambas BD | Guion B-06 completo; abrir los CSV en Excel |
| Transacciones y concurrencia (10 %) | Atomicidad pago y suscripción; sin superposición ni exceso de perfiles ante concurrencia; **explicar los mecanismos** | Demo M-06 en PASS; `SELECT ... FOR UPDATE` sobre la cuenta, `EXCLUDE USING gist`, trigger diferido de pago |
| Optimización (5 %) | Una consulta de cada motor antes y después, planes, mediciones, volumen e interpretación | `evidencia_indices/resultados.md` (1,9 M filas) y K-06 / evidencia de búsqueda en MongoDB |
| Seguridad (5 %) | Autenticación, permisos y pertenencia de perfiles en el servidor; contraseñas; privilegios mínimos | `accountId` desde el token, guards de cliente y administrador, bcrypt, `cineconecta_user` y `cineconecta_app` |

## 3. Banco de preguntas para el simulacro

Respuesta corta de referencia en cursiva. Marque quién respondió y si fue clara.

### Persistencia políglota y modelo
1. ¿Por qué no pusieron todo en PostgreSQL con JSONB? *Se podría, pero la validación por tipo,
   los índices sobre arreglos y la lectura de una serie con temporadas quedarían a cargo de la
   aplicación. Además las sesiones crecen sin límite y se agregan por perfil y por fecha.*
2. ¿Qué limitación de MongoDB les afectó? *No hay JOIN con PostgreSQL ni claves foráneas hacia el
   catálogo: la verificación se hace en la aplicación y el orden de escritura evita estados
   parciales.*
3. ¿Por qué los episodios están embebidos y las sesiones no? *Los episodios se leen siempre con su
   serie y son acotados; las sesiones crecen sin límite y se consultan solas.*
4. ¿Por qué copian `planId` en la sesión si ya está en PostgreSQL? *Para que el informe de consumo
   use el plan vigente al iniciar la sesión aunque el usuario cambie de plan, sin consultar
   PostgreSQL por cada sesión.*
5. ¿Para qué sirve `schemaVersion`? *Para evolucionar el documento sin migraciones que detengan el
   servicio: la aplicación sabe cómo leer cada versión.*

### Base relacional y transacciones
6. ¿Cómo garantizan que no haya suscripción sin pago? *Se insertan en la misma transacción dentro
   de `sp_contratar_suscripcion`, y un trigger diferido revisa al confirmar que toda suscripción
   tenga su pago.*
7. ¿Qué pasa si dos contrataciones de la misma cuenta llegan al mismo tiempo? *La función bloquea
   la fila de la cuenta con `FOR UPDATE`; la segunda espera, ve la suscripción vigente y es
   rechazada. La restricción de exclusión es la última barrera.*
8. ¿Cómo evitan exceder el máximo de perfiles con solicitudes simultáneas? *El trigger de perfiles
   también bloquea la cuenta antes de contar los perfiles activos.*
9. ¿Por qué el intervalo es `[startsAt, endsAt)`? *Para que una suscripción termine justo cuando
   empieza la siguiente sin superponerse.*

### Integración y aplicación
10. Expliquen paso a paso qué ocurre al dar *Reproducir*. *Guion B-04, sección 0:20.*
11. ¿Qué pasa si MongoDB se cae durante la demo? *Respuesta 503 controlada; contratación e informe
    de ingresos siguen funcionando.*
12. ¿Cómo se calcula el tiempo visto? *Unión de tramos realmente reproducidos; los saltos y los
    avances más rápidos que el tiempo real no suman. Se completa al 90 % o al finalizar.*
13. Si retiran un contenido, ¿qué pasa con quien lo tenía en Mi lista? *Se conserva y aparece como
    "No disponible"; no se puede reproducir ni aparece en "Continuar viendo".*
14. ¿Cómo funciona la búsqueda sin tildes y por palabras incompletas? *Se guarda `titleTokens`
    normalizado y se busca por prefijo con un índice.*

### Optimización
15. ¿Qué índice mejoró más y por qué? *En PostgreSQL `ix_subs_account_start` (≈6 veces en la
    verificación de reproducción); en MongoDB los de "Mi lista" y "Continuar viendo" (de leer
    toda la colección a leer unos pocos documentos).*
16. ¿Hubo algún índice que no ayudó? *El de pagos en el informe anual: la consulta lee ~20 % de la
    tabla y el costo está en el join y el ordenamiento.*
17. ¿Qué volumen usaron y por qué importa? *1,9 M de suscripciones y pagos en PostgreSQL; 60 mil
    sesiones y 250 mil listas en MongoDB. Con pocos datos todo cabe en memoria y no se ve la
    diferencia.*

### Seguridad
18. ¿Qué impide que un usuario vea perfiles de otra cuenta cambiando el ID en la URL? *El
    `accountId` sale del token firmado y cada consulta verifica el perfil contra esa cuenta en
    PostgreSQL.*
19. ¿Por qué los administradores no se crean desde la interfaz? *Para no exponer una operación que
    da privilegios; se cargan por script con contraseña con hash.*
20. ¿Con qué usuario se conecta la app a las bases? *`cineconecta_user` en PostgreSQL y
    `cineconecta_app` en MongoDB. Ninguno es dueño de las tablas; en MongoDB el rol solo puede borrar elementos de Mi lista, nunca contenidos ni sesiones.*

## 4. Registro del ensayo

| Fecha | Duración total | Bloques que se pasaron de tiempo | Preguntas sin respuesta clara | Ajuste acordado |
|-------|----------------|----------------------------------|-------------------------------|-----------------|
| | | | | |
