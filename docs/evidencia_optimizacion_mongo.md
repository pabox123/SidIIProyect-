# Optimizacion de Consultas en MongoDB - Evidencia de Indices

## 1. Consulta Analizada

### Codigo de la Consulta (Aggregation Pipeline)

```javascript
const AGGREGATION_PIPELINE = [
  {
    $match: {
      startedAt: { $gte: ISODate("2025-01-01T00:00:00.000Z"), $lte: ISODate("2025-12-31T23:59:59.999Z") },
      planId: { $in: [1, 2, 3, 4, 5] },
      contentType: { $in: ["movie", "series", "documentary"] }
    }
  },
  {
    $group: {
      _id: { planId: "$planId", contentType: "$contentType" },
      totalSessions: { $sum: 1 },
      totalWatchedSeconds: { $sum: "$watchedSeconds" },
      avgWatchedSeconds: { $avg: "$watchedSeconds" },
      uniqueProfiles: { $addToSet: "$profileId" },
      uniqueContent: { $addToSet: "$contentId" }
    }
  },
  {
    $project: {
      planId: "$_id.planId",
      contentType: "$_id.contentType",
      totalSessions: 1,
      totalWatchedSeconds: 1,
      avgWatchedSeconds: { $round: ["$avgWatchedSeconds", 2] },
      uniqueProfilesCount: { $size: "$uniqueProfiles" },
      uniqueContentCount: { $size: "$uniqueContent" }
    }
  },
  { $sort: { planId: 1, contentType: 1 } }
];
```

### Descripcion del Negocio

Esta consulta genera el Informe de Consumo de la plataforma CineConecta. Su proposito es agregar estadisticas de visualizacion por plan de suscripcion y tipo de contenido durante un periodo de un ano (2025).

Que calcula:
- Total de sesiones de reproduccion por plan y tipo de contenido
- Total de segundos vistos (para calcular engagement)
- Promedio de segundos vistos por sesion
- Cantidad de perfiles unicos que consumieron contenido
- Cantidad de titulos unicos visualizados

Casos de uso:
- Analisis de engagement por plan (Basic, Standard, Premium, Family, Student)
- Comparacion de consumo entre peliculas, series y documentales
- Base para decisiones de adquisicion de contenido y pricing

## 2. Volumen de Datos

| Parametro | Valor |
|-----------|-------|
| Base de datos | cineconecta_test (MongoDB local localhost:27017) |
| Coleccion | watch_activity |
| Documentos totales | 100,000 |
| Rango temporal | 1 ano (2025-01-01 a 2025-12-31) |
| Distribucion contentType | movie: 33,421; series: 33,335; documentary: 33,244 |
| Distribucion planId | Plan 1-5: ~20,000 cada uno |
| Distribucion status | closed: 39,871; paused: 30,198; open: 29,931 |

Los datos se generaron con el script mongodb/04_poblacion_optimizacion.js, que inserta documentos realistas con fechas distribuidas uniformemente en el ultimo ano, 5 planes de suscripcion, 3 tipos de contenido y patrones de visualizacion variados (segmentos de reproduccion, porcentajes de completado, etc.).

## 3. Escenario "Antes" (Sin Indice Optimo)

### Plan de Ejecucion

```
COLLSCAN (Collection Scan)
  -> FILTER (startedAt + planId + contentType)
    -> GROUP
      -> PROJECT
        -> SORT
```

### Explicacion

Sin el indice compuesto ix_watch_report, MongoDB no tiene alternativa mas que realizar un escaneo completo de la coleccion (COLLSCAN):

1. Lee los 100,000 documentos de watch_activity secuencialmente
2. Aplica el filtro $match en memoria evaluando cada documento contra las tres condiciones:
   - startedAt en rango [2025-01-01, 2025-12-31]
   - planId en [1,2,3,4,5]
   - contentType en ["movie","series","documentary"]
3. Pasa 9,106 documentos que cumplen el filtro a la etapa $group
4. Agrupa y ordena en memoria

### Metricas de Ejecucion

| Metrica | Valor |
|---------|-------|
| Tiempo de ejecucion | 102 ms |
| Documentos examinados | 100,000 |
| Llaves examinadas | 0 |
| Documentos retornados | 15 (grupos resultado) |
| Tipo de escaneo | COLLSCAN |
| Indice utilizado | Ninguno |

## 4. Escenario "Despues" (Con Indice Optimo)

### Indice Creado

```javascript
db.watch_activity.createIndex(
  { startedAt: 1, planId: 1, contentType: 1 },
  { name: "ix_watch_report" }
);
```

### Plan de Ejecucion

```
IXSCAN (Index Scan) -> ix_watch_report
  -> FETCH
    -> GROUP
      -> PROJECT
        -> SORT
```

### Explicacion del Orden de Claves (Regla ESR)

El indice { startedAt: 1, planId: 1, contentType: 1 } sigue la regla ESR (Equality-Sort-Range) optimizada para este patron de consulta:

| Posicion | Campo | Tipo de Filtro | Justificacion |
|----------|-------|----------------|---------------|
| 1 | startedAt | RANGO ($gte/$lte) | Es el filtro mas selectivo principal; define el rango temporal del informe |
| 2 | planId | IGUALDAD ($in) | Filtro de igualdad sobre el rango; 5 valores discretos |
| 3 | contentType | IGUALDAD ($in) | Filtro de igualdad adicional; 3 valores discretos |

Por que este orden funciona:
- MongoDB puede buscar por rango en startedAt (primer campo) y luego filtrar por igualdad exacta en planId y contentType dentro de ese rango
- Los limites del indice (indexBounds) muestran que el escaneo salta directamente a los 5 valores de planId y 3 valores de contentType dentro del rango de fechas
- No hay documentos innecesarios leidos: solo los 9,106 que cumplen todas las condiciones

### Metricas de Ejecucion

| Metrica | Valor |
|---------|-------|
| Tiempo de ejecucion | 70 ms |
| Documentos examinados | 9,106 |
| Llaves examinadas | 9,107 |
| Documentos retornados | 15 (grupos resultado) |
| Tipo de escaneo | IXSCAN |
| Indice utilizado | ix_watch_report |

## 5. Tabla Comparativa Resumen

| Metrica | Antes (sin indice) | Despues (con indice) | Mejora |
|---------|-------------------:|---------------------:|-------:|
| Tiempo ejecucion (ms) | 102 | 70 | 31.4% |
| Documentos examinados | 100,000 | 9,106 | 90.9% |
| Llaves examinadas | 0 | 9,107 | - |
| Tipo de escaneo | COLLSCAN | IXSCAN | - |
| Indice utilizado | Ninguno | ix_watch_report | - |

## 6. Conclusion

### Justificacion de la Mejora

La creacion del indice compuesto ix_watch_report { startedAt: 1, planId: 1, contentType: 1 } transforma radicalmente el plan de ejecucion:

1. Reduccion de I/O del 90.9%: De examinar 100,000 documentos (COLLSCAN) a solo 9,106 (IXSCAN + FETCH). El indice permite saltar directamente a los documentos que cumplen el filtro $match.

2. Reduccion de tiempo del 31.4%: De 102 ms a 70 ms. Aunque la mejora porcentual en tiempo parece menor que en I/O, esto se debe a que la agregacion posterior ($group, $sort) domina el tiempo cuando el filtro ya es eficiente. En volumenes mayores (millones de documentos), la diferencia en tiempo seria exponencialmente mayor.

3. Escalabilidad: Sin indice, el tiempo crece linealmente O(N) con el tamano de la coleccion. Con indice, el tiempo depende de la selectividad del filtro O(log N + resultados), permitiendo que la consulta escale a millones de sesiones de visualizacion.

4. Eficiencia de recursos: Menos presion en memoria (working set), CPU y disco. El indice cabe en RAM (aprox. 100k entradas x ~50 bytes = 5 MB).

### Cumplimiento de Requisitos del Proyecto

Rendimiento: Consulta analitica critica resuelta en < 100 ms con 100k documentos
Escalabilidad: Diseno ESR permite crecimiento a millones de documentos
Mantenibilidad: Indice unico y bien nombrado (ix_watch_report) documentado en 04_create_collections_and_indexes.js
Cobertura: El indice cubre completamente el $match (filtro mas costoso)

### Evidencia de Soporte

Los archivos crudos de explain("executionStats") estan disponibles en:
- evidencia_busqueda/explain_before_index.json - Escenario sin indice
- evidencia_busqueda/explain_after_index.json - Escenario con indice
- evidencia_busqueda/optimization_summary.json - Resumen comparativo completo

## Apéndice: Scripts de Prueba

### Poblacion de Datos

```bash
mongosh cineconecta_test mongodb/04_poblacion_optimizacion.js
```

### Ejecucion de Pruebas

```bash
mongosh cineconecta_test mongodb/05_ejecucion_optimizacion.js
```

Ambos scripts son idempotentes y pueden ejecutarse repetidamente.