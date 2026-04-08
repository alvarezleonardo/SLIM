/**
 * SLIM — Asistente para Estudio Jurídico
 * Author: Leonardo Alvarez
 *
 * Caso de uso: un abogado accede al resumen de sus expedientes activos.
 * El sistema envía al LLM el estado de cada causa, plazos procesales y
 * próximas actuaciones para generar un reporte de agenda legal.
 *
 * Con SLIM, 8 expedientes activos caben en ~280 tokens vs ~680 en JSON.
 * En un estudio que maneja 50+ causas, el ahorro escala significativamente.
 *
 * Run: npx tsx examples/legal-assistant.ts
 */

import { encode, SlimTemplate, SlimSchema, slimParse } from "@slim-format/core";

const abogado = {
  nombre: "Dra. Valeria Quiroga",
  matricula: "CPACF 48.392",
  especialidades: ["derecho laboral", "derecho comercial"],
  juzgados_habituales: ["CNAT Sala IV", "CNAT Sala VII", "Juzgado Comercial Nº 8"],
};

const expedientes = [
  {
    id: "EXP-2024-0847",
    caratula: "García, Juan c/ Logística del Sur SA s/ despido",
    fuero: "laboral",
    juzgado: "CNAT Sala IV",
    estado: "en_juicio",
    etapa: "alegatos",
    cliente: "actor",
    proximo_vencimiento: "2026-04-14",
    accion_requerida: "Presentar alegatos — 8 días hábiles restantes",
    monto_reclamado_usd: 42000,
  },
  {
    id: "EXP-2023-1203",
    caratula: "Distribuidora Norte SA c/ Proveedor XYZ SRL s/ cobro de pesos",
    fuero: "comercial",
    juzgado: "Juzgado Comercial Nº 8",
    estado: "ejecucion",
    etapa: "subasta",
    cliente: "actor",
    proximo_vencimiento: "2026-04-11",
    accion_requerida: "Publicar edictos de subasta — URGENTE, vence en 3 días",
    monto_reclamado_usd: 18500,
  },
  {
    id: "EXP-2025-0391",
    caratula: "Romero, Claudia c/ Moda Express SA s/ accidente de trabajo",
    fuero: "laboral",
    juzgado: "CNAT Sala VII",
    estado: "prueba",
    etapa: "pericial_medica",
    cliente: "actor",
    proximo_vencimiento: "2026-04-22",
    accion_requerida: "Controlar informe pericial médico cuando ingrese al expediente",
    monto_reclamado_usd: 95000,
  },
  {
    id: "EXP-2024-2081",
    caratula: "Tech Solutions SRL s/ concurso preventivo",
    fuero: "comercial",
    juzgado: "Juzgado Comercial Nº 8",
    estado: "concurso",
    etapa: "verificacion_creditos",
    cliente: "sindico",
    proximo_vencimiento: "2026-05-03",
    accion_requerida: "Presentar informe individual de verificación",
    monto_reclamado_usd: 0,
  },
  {
    id: "EXP-2025-1147",
    caratula: "López, Marcos c/ Constructora Andina SA s/ despido",
    fuero: "laboral",
    juzgado: "CNAT Sala IV",
    estado: "mediacion",
    etapa: "audiencia_pendiente",
    cliente: "actor",
    proximo_vencimiento: "2026-04-17",
    accion_requerida: "Audiencia de mediación — preparar propuesta de conciliación",
    monto_reclamado_usd: 28000,
  },
];

const feriados_judiciales = ["2026-04-13", "2026-04-14"]; // Semana Santa

const slimAbogado     = encode(abogado);
const slimExpedientes = encode(expedientes);
const slimFeriados    = encode(feriados_judiciales);

const jsonTotal = JSON.stringify({ abogado, expedientes, feriados_judiciales }, null, 2);
const slimTotal = [slimAbogado, slimExpedientes, slimFeriados].join("\n");

console.log("══════════════════════════════════════════");
console.log("  SLIM — Asistente para Estudio Jurídico");
console.log("══════════════════════════════════════════\n");

console.log("👩‍⚖️ Abogada (SLIM):\n" + slimAbogado);
console.log("\n📁 Expedientes activos (SLIM):\n" + slimExpedientes);
console.log("\n📅 Feriados judiciales (SLIM):\n" + slimFeriados);

console.log(`\nJSON: ${jsonTotal.length} chars (~${Math.round(jsonTotal.length / 4)} tokens)`);
console.log(`SLIM: ${slimTotal.length} chars (~${Math.round(slimTotal.length / 4)} tokens)`);
console.log(`Reducción: ${(((jsonTotal.length - slimTotal.length) / jsonTotal.length) * 100).toFixed(1)}%`);

const agendaTemplate = SlimTemplate.define(`
@template agenda-legal
@budget 1000

Sos un asistente legal que prepara el reporte diario de un estudio jurídico.
Respondé en español. Usá lenguaje jurídico preciso pero sin tecnicismos innecesarios.

## Perfil de la abogada
{{data:abogada}}

## Expedientes activos
{{data:expedientes}}

## Feriados judiciales próximos
{{data:feriados}}

## Reporte requerido
Hoy es 2026-04-08. Generá un reporte ejecutivo con:
1. URGENTES (vencen en 5 días hábiles): acción específica requerida
2. PRÓXIMOS (vencen en 6-15 días): estado y preparación necesaria
3. ALERTAS: plazos que se cruzan con feriados judiciales
4. Ordenados por urgencia decreciente
`);

const { text, tokenCount } = agendaTemplate.render({
  data: { abogada: abogado, expedientes, feriados: feriados_judiciales },
});

const reporteSchema = SlimSchema.define({
  urgentes:  { type: "array",  required: true  },
  proximos:  { type: "array",  required: false },
  alertas:   { type: "array",  required: false },
  resumen:   { type: "string", required: true  },
});

const reporteSimulado = {
  urgentes: [
    "EXP-2023-1203 — Publicar edictos de subasta ANTES del 2026-04-11 (3 días hábiles). CRÍTICO.",
    "EXP-2024-0847 — Presentar alegatos antes del 2026-04-14. OJO: 13/4 y 14/4 son feriados — plazo real es 2026-04-10.",
  ],
  proximos: [
    "EXP-2025-1147 — Audiencia de mediación 2026-04-17. Preparar propuesta de conciliación.",
    "EXP-2025-0391 — Monitorear expediente por informe pericial médico pendiente.",
  ],
  alertas: [
    "Feriados 13-14/04 (Semana Santa) afectan plazos de EXP-2024-0847. El plazo de alegatos (14/4) cae en feriado — verificar si el plazo corre.",
  ],
  resumen: "Semana crítica: 2 vencimientos urgentes en los próximos 3 días. Priorizar EXP-2023-1203 (edictos) y EXP-2024-0847 (alegatos) hoy.",
};

const validacion = slimParse(reporteSimulado, reporteSchema, "strict");
console.log("\n══════════════════════════════════════════");
console.log("  Reporte legal generado (simulado)");
console.log("══════════════════════════════════════════");
console.log(`Schema OK : ${validacion.ok ? "✅" : "❌"}`);
console.log(`\n🔴 URGENTES (${reporteSimulado.urgentes.length}):`);
reporteSimulado.urgentes.forEach(u => console.log(`  • ${u}`));
console.log(`\n🟡 PRÓXIMOS (${reporteSimulado.proximos?.length ?? 0}):`);
reporteSimulado.proximos?.forEach(p => console.log(`  • ${p}`));
console.log(`\n⚠️  ALERTAS:`);
reporteSimulado.alertas?.forEach(a => console.log(`  • ${a}`));
console.log(`\n📊 ${reporteSimulado.resumen}`);
console.log(`\nPrompt tokens: ${tokenCount}`);
