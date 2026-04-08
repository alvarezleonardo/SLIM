/**
 * SLIM — Asistente Personal de Secretaria
 * Author: Leonardo Alvarez
 *
 * Caso de uso: una secretaria ejecutiva que usa un LLM para preparar el briefing
 * diario de su jefe. El sistema le manda agenda, tareas y contactos como contexto.
 *
 * Con SLIM el prompt consume la mitad de tokens que con JSON, lo que permite
 * incluir más contexto dentro del mismo presupuesto.
 *
 * Run: npx tsx examples/secretary-assistant.ts
 */

import { encode, SlimTemplate, SlimSchema, slimParse } from "@slim-format/core";

// ─── Datos del día ───────────────────────────────────────────────────────────

const agenda = [
  { hora: "09:00", duracion: 30,  tipo: "llamada",   asunto: "Seguimiento contrato Grupo Vega",       contacto: "Lic. Ramírez",    sala: null        },
  { hora: "10:30", duracion: 60,  tipo: "reunion",   asunto: "Revisión presupuesto Q2",               contacto: "Equipo Finanzas", sala: "Conf. A"   },
  { hora: "12:00", duracion: 90,  tipo: "almuerzo",  asunto: "Networking — Cámara de Comercio",       contacto: "Varios",          sala: null        },
  { hora: "15:00", duracion: 45,  tipo: "reunion",   asunto: "Demo producto nuevo proveedor",          contacto: "TechSoft SA",     sala: "Conf. B"   },
  { hora: "17:00", duracion: 20,  tipo: "llamada",   asunto: "Confirmación viaje a Montevideo",        contacto: "Agencia Viajes",  sala: null        },
];

const tareas = [
  { prioridad: "alta",   vence: "hoy",      estado: "pendiente",   descripcion: "Firmar y escanear contrato Grupo Vega (3 copias)" },
  { prioridad: "alta",   vence: "hoy",      estado: "pendiente",   descripcion: "Reservar sala Conf. A para las 10:30 — catering para 8 personas" },
  { prioridad: "media",  vence: "mañana",   estado: "pendiente",   descripcion: "Enviar informe mensual a Dirección General" },
  { prioridad: "media",  vence: "mañana",   estado: "en-curso",    descripcion: "Coordinar tickets y hotel para viaje Montevideo 18-20 abril" },
  { prioridad: "baja",   vence: "viernes",  estado: "pendiente",   descripcion: "Actualizar directorio interno de proveedores" },
];

const jefe = {
  nombre: "Dr. Adrián Molina",
  cargo: "Director General",
  preferencias: {
    llamadas: "no antes de 09:00, no después de 18:00",
    reuniones: "máximo 3 por día, con 30 min de buffer entre ellas",
    comunicacion: "resúmenes breves, bullets, sin jerga técnica",
  },
};

// ─── Codificar con SLIM ───────────────────────────────────────────────────────

const slimAgenda  = encode(agenda);
const slimTareas  = encode(tareas);
const slimJefe    = encode(jefe);

const jsonAgenda  = JSON.stringify(agenda,  null, 2);
const jsonTareas  = JSON.stringify(tareas,  null, 2);
const jsonJefe    = JSON.stringify(jefe,    null, 2);

console.log("══════════════════════════════════════════");
console.log("  SLIM — Asistente Personal de Secretaria");
console.log("══════════════════════════════════════════\n");

console.log("📅 AGENDA (SLIM):\n" + slimAgenda);
console.log("\n📋 TAREAS (SLIM):\n" + slimTareas);
console.log("\n👤 PERFIL JEFE (SLIM):\n" + slimJefe);

const totalSlim = slimAgenda.length + slimTareas.length + slimJefe.length;
const totalJson  = jsonAgenda.length  + jsonTareas.length  + jsonJefe.length;

console.log("\n══════════════════════════════════════════");
console.log("  Comparación de tamaño del contexto");
console.log("══════════════════════════════════════════");
console.log(`JSON total  : ${totalJson} caracteres`);
console.log(`SLIM total  : ${totalSlim} caracteres`);
console.log(`Reducción   : ${(((totalJson - totalSlim) / totalJson) * 100).toFixed(1)}%`);
console.log(`Tokens JSON : ~${Math.round(totalJson  / 4)}`);
console.log(`Tokens SLIM : ~${Math.round(totalSlim / 4)}`);
console.log(`Tokens ahorrados : ~${Math.round((totalJson - totalSlim) / 4)}`);

// ─── Template para el briefing ────────────────────────────────────────────────

const briefingTemplate = SlimTemplate.define(`
@template briefing-diario
@budget 1200

Sos el asistente personal de {{input:jefe}}. Preparas el briefing de inicio de jornada.
Sé conciso, usa bullets, y destacá las prioridades del día.

## Agenda de hoy
{{data:agenda}}

## Tareas pendientes
{{data:tareas}}

## Tu tarea
Preparar un briefing ejecutivo de máximo 150 palabras que incluya:
- Resumen de la agenda (mencionar si hay conflictos de horario o buffers insuficientes)
- Top 3 tareas urgentes
- Alguna sugerencia o alerta si corresponde

Responder en español, tono profesional pero directo.
`);

const { text, tokenCount } = briefingTemplate.render({
  data:  { agenda,  tareas },
  input: { jefe: `${jefe.nombre} (${jefe.cargo})` },
});

console.log("\n══════════════════════════════════════════");
console.log("  Prompt generado para el LLM");
console.log("══════════════════════════════════════════");
console.log(text);
console.log(`\n→ Tokens estimados del prompt: ${tokenCount}`);

// ─── Schema de validación de respuesta ───────────────────────────────────────

const respuestaSchema = SlimSchema.define({
  resumen_agenda:  { type: "string",  required: true  },
  tareas_urgentes: { type: "array",   required: true  },
  alertas:         { type: "array",   required: false },
});

// Simulamos una respuesta del LLM (en producción vendría del modelo)
const respuestaSimulada = {
  resumen_agenda:  "3 reuniones + 2 llamadas. Buffer 09:00-10:30 justo — riesgo de demora si la llamada Vega se extiende.",
  tareas_urgentes: ["Firmar contrato Grupo Vega", "Reservar catering Conf. A", "Confirmar viaje Montevideo"],
  alertas:         ["Almuerzo 12:00-13:30 deja solo 90 min antes de la reunión 15:00"],
};

const resultado = slimParse(respuestaSimulada, respuestaSchema, "strict");
console.log("\n══════════════════════════════════════════");
console.log("  Validación de respuesta del LLM");
console.log("══════════════════════════════════════════");
console.log(`Schema válido : ${resultado.ok ? "✅ SÍ" : "❌ NO"}`);
if (resultado.ok) {
  console.log(`Alertas       : ${resultado.data.alertas?.length ?? 0}`);
  console.log(`Tareas top    : ${(resultado.data.tareas_urgentes as string[]).join(" | ")}`);
}
