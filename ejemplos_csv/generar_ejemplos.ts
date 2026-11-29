// Script para generar archivos CSV de ejemplo
// Ejecutar con: npx ts-node ejemplos_csv/generar_ejemplos.ts

import { toCsv, formatNumber, formatMinutes, buildFilename } from '../backend/src/common/http/csv';

// Datos de ejemplo para "Ingresos por plan"
const ingresosRows = [
  {
    planId: 1,
    planName: 'Básico',
    planPrice: formatNumber(10000),
    subscriptions: 6,
    totalRevenue: formatNumber(60000),
  },
  {
    planId: 2,
    planName: 'Estándar',
    planPrice: formatNumber(25000),
    subscriptions: 6,
    totalRevenue: formatNumber(150000),
  },
  {
    planId: 3,
    planName: 'Premium',
    planPrice: formatNumber(45000),
    subscriptions: 5,
    totalRevenue: formatNumber(225000),
  },
  {
    planId: 4,
    planName: 'Plan con "comillas" y; punto y coma',
    planPrice: formatNumber(50000),
    subscriptions: 2,
    totalRevenue: formatNumber(100000),
  },
  {
    planId: 5,
    planName: '=Fórmula inyectada',
    planPrice: formatNumber(1000),
    subscriptions: 1,
    totalRevenue: formatNumber(1000),
  },
];

const ingresosColumns = [
  { key: 'planId', header: 'ID del plan' },
  { key: 'planName', header: 'Plan' },
  { key: 'planPrice', header: 'Precio del plan (COP)' },
  { key: 'subscriptions', header: 'Suscripciones adquiridas' },
  { key: 'totalRevenue', header: 'Total recaudado (COP)' },
];

// Datos de ejemplo para "Consumo por plan y tipo"
const consumoRows = [
  {
    planId: 1,
    planName: 'Básico',
    contentType: 'Película',
    sessions: 3,
    completedSessions: 2,
    distinctProfiles: 2,
    minutesWatched: formatMinutes(176.67),
  },
  {
    planId: 2,
    planName: 'Estándar',
    contentType: 'Documental',
    sessions: 2,
    completedSessions: 1,
    distinctProfiles: 2,
    minutesWatched: formatMinutes(116.67),
  },
  {
    planId: 2,
    planName: 'Estándar',
    contentType: 'Película',
    sessions: 2,
    completedSessions: 1,
    distinctProfiles: 2,
    minutesWatched: formatMinutes(120.00),
  },
  {
    planId: 2,
    planName: 'Estándar',
    contentType: 'Serie',
    sessions: 3,
    completedSessions: 2,
    distinctProfiles: 3,
    minutesWatched: formatMinutes(104.17),
  },
  {
    planId: 3,
    planName: 'Premium',
    contentType: 'Documental',
    sessions: 2,
    completedSessions: 0,
    distinctProfiles: 2,
    minutesWatched: formatMinutes(65.00),
  },
  {
    planId: 3,
    planName: 'Premium',
    contentType: 'Película',
    sessions: 1,
    completedSessions: 1,
    distinctProfiles: 1,
    minutesWatched: formatMinutes(66.67),
  },
  {
    planId: 3,
    planName: 'Premium',
    contentType: 'Serie',
    sessions: 1,
    completedSessions: 1,
    distinctProfiles: 1,
    minutesWatched: formatMinutes(41.67),
  },
  {
    planId: 4,
    planName: 'Plan con "comillas"',
    contentType: 'Serie',
    sessions: 5,
    completedSessions: 3,
    distinctProfiles: 4,
    minutesWatched: formatMinutes(250.50),
  },
];

const consumoColumns = [
  { key: 'planId', header: 'ID del plan' },
  { key: 'planName', header: 'Plan' },
  { key: 'contentType', header: 'Tipo de contenido' },
  { key: 'sessions', header: 'Sesiones' },
  { key: 'completedSessions', header: 'Sesiones completadas' },
  { key: 'distinctProfiles', header: 'Perfiles distintos' },
  { key: 'minutesWatched', header: 'Minutos visualizados' },
];

// Generar CSVs
const ingresosCsv = toCsv(ingresosColumns, ingresosRows);
const consumoCsv = toCsv(consumoColumns, consumoRows);

// Nombres de archivo
const ingresosFilename = buildFilename('informe_ingresos_por_plan', '2026-11-01', '2026-11-30');
const consumoFilename = buildFilename('informe_consumo_por_plan_y_tipo', '2026-11-01', '2026-11-30');

const fs = require('fs');
const path = require('path');

const outputDir = path.join(__dirname);
fs.writeFileSync(path.join(outputDir, ingresosFilename), ingresosCsv, 'utf8');
fs.writeFileSync(path.join(outputDir, consumoFilename), consumoCsv, 'utf8');

console.log(`Generado: ${ingresosFilename}`);
console.log(`Generado: ${consumoFilename}`);
console.log('\n--- Vista previa Ingresos ---');
console.log(ingresosCsv);
console.log('\n--- Vista previa Consumo ---');
console.log(consumoCsv);