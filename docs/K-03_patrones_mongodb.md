# Patrones de diseño en MongoDB — CineConecta
## 1. Patrones aplicados en el modelo

| Patrón | Dónde se usa | Qué resuelve en CineConecta |
|--------|--------------|-----------------------------|
| **Documentos embebidos** | `catalog_items.type = "series"` → `seasons[].episodes[]` | Lectura atómica de serie completa (temporadas + episodios) en un solo `findOne` |
| **Polimorfismo de esquema (campo `type`)** | `catalog_items` (movie / series / documentary) | Tres estructuras distintas en una sola colección; consultas unificadas con filtros por `type` |
| **Referencia extendida (copia de campos)** | `watch_activity` guarda `planId`, `subscriptionId`, `contentType`, `durationSeconds`, `seasonNumber`, `episodeNumber` | Snapshot inmutable de la sesión: el informe de consumo usa el plan vigente *en ese momento*, no el actual |
| **Versionado de esquema (`schemaVersion`)** | `catalog_items.schemaVersion` (entero ≥ 1) | Evolución futura sin migraciones masivas; documentos v1 conviven con v2+ |

---

## 2. Análisis por patrón

### 2.1 Documentos embebidos — Episodios dentro de la serie

**Implementación**
```json
{
  "_id": "ser_000201",
  "type": "series",
  "title": "Los Hijos del Cauca",
  "seasons": [
    { "seasonNumber": 1, "description": "...", "episodes": [
      { "episodeId": "epi_0002001", "number": 1, "title": "El regreso", "durationMinutes": 45 },
      { "episodeId": "epi_0002002", "number": 2, "title": "La herencia", "durationMinutes": 47 }
    ]},
    { "seasonNumber": 2, "description": "...", "episodes": [ ... ] }
  ]
}
```

**Ventajas**

| Aspecto | Beneficio |
|---------|-----------|
| **Lectura atómica** | `findOne({ _id: "ser_000201" })` trae serie + temporadas + episodios en 1 I/O; sin `$lookup` ni `$unwind` |
| **Consistencia transaccional** | No hay riesgo de episodios huérfanos ni series sin episodios; todo se escribe en una operación |
| **Simplicidad de consulta** | Consulta 4 (`mongodb/03_consultas.js` línea 58) resuelve el detalle completo sin agregaciones |
| **Rendimiento en catálogo** | La operación más frecuente ("abrir serie") es O(1) por `_id` |

**Limitaciones**

| Aspecto | Riesgo / Mitigación |
|---------|---------------------|
| **Límite 16 MB BSON** | Serie típica: 8–13 eps/temporada × ~200 bytes/ep = < 50 KB. Incluso 200 episodios ≈ 400 KB. **No es riesgo real** |
| **Unicidad dentro de arrays** | Mongo no valida `seasonNumber` único ni `episode.number` único por temporada. **Se valida en aplicación** antes de persistir (`catalog-rules.ts`) |
| **Crecimiento no acotado** | Si una serie tuviera miles de episodios, el documento crecería. **No aplica al dominio** (series de TV, no clips cortos) |
| **Actualizaciones parciales** | Agregar una temporada requiere leer/escribir el doc completo. **Frecuencia baja** (administrativa, no en caliente) |

**Veredicto**: **Acertado**. La cardinalidad acotada y la ausencia de consultas independientes a episodios justifican el embebido.

---

### 2.2 Polimorfismo de esquema — Un solo `catalog_items` con `type`

**Implementación**
- Validator `$jsonSchema` con `oneOf` de 3 ramas (movie, series, documentary)
- Campos base obligatorios para todos: `_id`, `type`, `title`, `synopsis`, `releaseYear`, `genres`, `productionCountries`, `audioLanguages`, `subtitleLanguages`, `ageRating`, `coverUrl`, `status`, `schemaVersion`, `createdAt`, `updatedAt`
- Campos específicos por rama (ver `mongodb/04_create_collections_and_indexes.js` líneas 63–158)

**Ventajas**

| Aspecto | Beneficio |
|---------|-----------|
| **Consultas unificadas** | Búsqueda/filtro (Q1, Q2, Q3) corren sobre una colección; índices compuestos (`ix_catalog_browse`, `ix_catalog_title_tokens`) sirven a los 3 tipos |
| **Paginación y orden global** | `sort({ releaseYear: -1, _id: 1 })` funciona tras tipos sin `union` ni lógica de aplicación |
| **Administración simple** | Un CRUD, una tabla admin, validación centralizada en el validator |
| **Evolución por versión** | `schemaVersion` permite añadir campos a una rama sin tocar documentos viejos |

**Limitaciones**

| Aspecto | Riesgo / Mitigación |
|---------|---------------------|
| **Validator complejo** | `oneOf` con 3 ramas anidadas es verboso y propenso a errores de sintaxis. **Mitigado**: probado con datos sintéticos (K-03) y ejemplos reales |
| **Campos "prohibidos" por tipo** | Película no debe tener `seasons`; serie no debe tener `durationMinutes` raíz. **Validado en 2 capas**: DTO (class-validator) + `$jsonSchema` (`not: { required: [...] }`) |
| **Índices más anchos** | Índices compuestos incluyen campos que no aplican a todos los tipos (ej. `genres` en documentales sí, pero `seasons` no se indexa). **Impacto mínimo**: cardinalidad baja (5k docs) |
| **Consultas con `$type` implícito** | Filtros como `type: "movie"` añaden predicado en casi todas las queries. **No es overhead**: el optimizador lo usa para acotar el IXSCAN |

**Veredicto**: **Acertado**. La alternativa (3 colecciones separadas) obligaría a `$unionWith` en cada búsqueda y duplicaría índices/admin.

---

### 2.3 Referencia extendida — Snapshot en `watch_activity`

**Implementación**
```json
{
  "_id": ObjectId("..."),
  "accountId": 1042,
  "profileId": 3087,
  "contentId": "ser_000201",
  "contentType": "series",
  "episodeId": "epi_0002001",
  "seasonNumber": 1,
  "episodeNumber": 1,
  "planId": 2,
  "subscriptionId": 5518,
  "startedAt": ISODate("2026-11-12T20:15:00Z"),
  "durationSeconds": 2700,
  "watchedSeconds": 1980,
  ...
}
```

**Ventajas**

| Aspecto | Beneficio |
|---------|-----------|
| **Informe cross-DB correcto** | Consulta 7 agrupa por `planId` + `contentType` *del momento de la sesión*. Si el usuario cambia de plan después, la sesión histórica no muta |
| **Inmutabilidad garantizada** | `watch_activity` nunca se actualiza (solo insert). `endedAt` opcional permite sesiones abiertas; upsert por `_id` generado por app evita duplicados en reintentos |
| **Consultas sin `$lookup`** | Agrupaciones por `planId`, `contentType`, `seasonNumber` resuelven directo; no hay join a `catalog_items` ni a PostgreSQL |
| **Duración "como se vio"** | `durationSeconds` captura la duración del episodio *en ese instante*. Si el admin corrige la duración después, la sesión vieja sigue refleando lo real |

**Limitaciones**

| Aspecto | Riesgo / Mitigación |
|---------|---------------------|
| **Duplicación intencional** | `planId`, `subscriptionId`, `contentType`, `durationSeconds`, `seasonNumber`, `episodeNumber` se repiten en cada sesión. **Tamaño**: 60k sesiones × ~300 bytes = ~18 MB extra. **Aceptable** |
| **Sin sincronización** | Si `catalog_items` corrige un `episodeId`, las sesiones viejas quedan con el ID viejo. **Por diseño**: son snapshots, no referencias vivas |
| **Integridad referencial "suave"** | No hay FK. `contentId`/`episodeId` se validan en app al insertar. **Índices en `profileId`, `contentId`** sirven para consultas + integridad suave |

**Veredicto**: **Acertado**. Es el patrón canónico para "event sourcing ligero" / auditoría inmutable en MongoDB.

---

### 2.4 Versionado de esquema — `schemaVersion`

**Implementación**
- Campo obligatorio `schemaVersion: { bsonType: "number", minimum: 1 }` en validator base
- Documentos actuales: `schemaVersion: 1`
- Migración futura: scripts de actualización por lotes que incrementan `schemaVersion` y añaden/transforman campos

**Ventajas**

| Aspecto | Beneficio |
|---------|-----------|
| **Cero migraciones bloqueantes** | Documentos v1 y v2+ conviven; la app lee ambos (campos opcionales con defaults en DTO) |
| **Rollback trivial** | Si una migración falla, no hay `ALTER TABLE` que revertir; solo no se ejecuta el script de subida |
| **Auditoría implícita** | `schemaVersion` dice qué "generación" de esquema tiene cada doc |

**Limitaciones**

| Aspecto | Riesgo / Mitigación |
|---------|---------------------|
| **Lógica de lectura en app** | El código debe manejar campos ausentes en v1 (ej. `titleSearch`, `titleTokens` añadidos en migración K-01). **Mitigado**: `buildTitleSearch`/`buildTitleTokens` en `search-normalize.ts` calculan on-the-fly si faltan |
| **Validator no exige campos nuevos en v1** | `validationLevel: "strict"` solo valida al insertar/actualizar. Docs viejos sin `titleSearch` pasan. **OK**: migración `06_migracion_busqueda.js` los rellena antes de activar validación estricta |

**Veredicto**: **Acertado**. Patrón estándar en MongoDB para esquemas en evolución.

---

## 3. Tabla resumen: Ventajas vs Limitaciones

| Patrón | Ventaja principal | Limitación principal | Decisión |
|--------|-------------------|----------------------|----------|
| **Embebidos (episodios)** | 1 lectura atómica para "abrir serie" | Unicidad en arrays no nativa; valida app | ✅ Mantener |
| **Polimorfismo (`type`)** | Búsqueda/unificación + admin simple | Validator verboso; campos "prohibidos" por tipo | ✅ Mantener |
| **Referencia extendida (snapshot)** | Informe cross-DB correcto + inmutabilidad | Duplicación controlada (~18 MB en 60k sesiones) | ✅ Mantener |
| **Versionado (`schemaVersion`)** | Migraciones no bloqueantes + rollback fácil | App debe tolerar campos opcionales | ✅ Mantener |

---

## 4. Patrones NO usados (y por qué)

| Patrón | Por qué no aplica |
|--------|-------------------|
| **Bucketing** (agrupar docs por tiempo) | `watch_activity` se consulta por `profileId` + rango temporal, no por buckets fijos |
| **Attribute pattern** (clave-valor para campos variables) | Esquema polimórfico con `oneOf` ya resuelve variabilidad por tipo |
| **Computed pattern** (pre-calcular en escritura) | `watchedSeconds` se calcula en app (`playback-rules.ts`), no en BD; no hay agregaciones costosas en caliente |
| **Outlier pattern** (mover docs grandes a colección aparte) | No hay documentos outliers; cardinalidad de episodios acotada |
