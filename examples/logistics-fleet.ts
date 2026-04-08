/**
 * SLIM — Logística: Optimización de Flota
 * Author: Leonardo Alvarez
 *
 * Caso de uso: un despachante de logística tiene en pantalla el estado de su
 * flota de repartidores en tiempo real. El sistema le manda al LLM el mapa
 * de pedidos pendientes, repartidores disponibles y restricciones para
 * sugerir reasignaciones y detectar demoras antes de que ocurran.
 *
 * Con SLIM el estado completo de una flota de 10 repartidores + 15 pedidos
 * cabe en ~320 tokens vs ~780 en JSON.
 *
 * Run: npx tsx examples/logistics-fleet.ts
 */

import { encode, SlimTemplate, SlimSchema, slimParse } from "@slim-format/core";

const repartidores = [
  { id: "R01", nombre: "Diego M.",  zona: "Palermo",       estado: "en_entrega", pedidos_activos: 2, pedidos_completados_hoy: 8,  capacidad_restante: 3, vehiculo: "moto",  eta_libre_min: 25 },
  { id: "R02", nombre: "Ana L.",    zona: "Recoleta",      estado: "libre",      pedidos_activos: 0, pedidos_completados_hoy: 11, capacidad_restante: 5, vehiculo: "moto",  eta_libre_min: 0  },
  { id: "R03", nombre: "Carlos P.", zona: "Belgrano",      estado: "en_entrega", pedidos_activos: 3, pedidos_completados_hoy: 6,  capacidad_restante: 2, vehiculo: "auto",  eta_libre_min: 40 },
  { id: "R04", nombre: "Laura G.",  zona: "Villa Urquiza",  estado: "break",      pedidos_activos: 0, pedidos_completados_hoy: 9,  capacidad_restante: 5, vehiculo: "moto",  eta_libre_min: 15 },
  { id: "R05", nombre: "Tomás R.",  zona: "Caballito",     estado: "libre",      pedidos_activos: 0, pedidos_completados_hoy: 4,  capacidad_restante: 5, vehiculo: "bici",  eta_libre_min: 0  },
  { id: "R06", nombre: "Mariana S.","zona": "Palermo",     estado: "demorado",   pedidos_activos: 2, pedidos_completados_hoy: 5,  capacidad_restante: 3, vehiculo: "moto",  eta_libre_min: 60 },
  { id: "R07", nombre: "Javier O.", zona: "San Telmo",     estado: "libre",      pedidos_activos: 0, pedidos_completados_hoy: 13, capacidad_restante: 5, vehiculo: "moto",  eta_libre_min: 0  },
];

const pedidos_pendientes = [
  { id: "PED-2841", zona: "Palermo",      prioridad: "alta",   peso_kg: 0.5, sla_min: 30, cliente_vip: true,  asignado_a: null  },
  { id: "PED-2842", zona: "Recoleta",     prioridad: "normal", peso_kg: 1.2, sla_min: 60, cliente_vip: false, asignado_a: "R02" },
  { id: "PED-2843", zona: "Palermo",      prioridad: "alta",   peso_kg: 0.3, sla_min: 25, cliente_vip: true,  asignado_a: "R06" },
  { id: "PED-2844", zona: "Belgrano",     prioridad: "normal", peso_kg: 2.1, sla_min: 60, cliente_vip: false, asignado_a: null  },
  { id: "PED-2845", zona: "Caballito",    prioridad: "baja",   peso_kg: 0.8, sla_min: 90, cliente_vip: false, asignado_a: null  },
  { id: "PED-2846", zona: "Villa Urquiza","prioridad": "alta",  peso_kg: 0.4, sla_min: 35, cliente_vip: false, asignado_a: null  },
  { id: "PED-2847", zona: "San Telmo",    prioridad: "normal", peso_kg: 3.5, sla_min: 60, cliente_vip: false, asignado_a: null  },
];

const contexto_operacion = {
  hora_actual: "14:32",
  clima: "lluvia_leve",
  trafico: "moderado",
  zona_con_incidente: "Av. Santa Fe entre Callao y Uruguay — corte parcial",
  pedidos_en_riesgo_sla: 2,
};

const slimRepartidores = encode(repartidores);
const slimPedidos      = encode(pedidos_pendientes);
const slimContexto     = encode(contexto_operacion);

const jsonTotal = JSON.stringify({ repartidores, pedidos_pendientes, contexto_operacion }, null, 2);
const slimTotal = slimRepartidores.length + slimPedidos.length + slimContexto.length;

console.log("══════════════════════════════════════════");
console.log("  SLIM — Logística: Optimización de Flota");
console.log("══════════════════════════════════════════\n");

console.log("🏍️  Repartidores (SLIM):\n" + slimRepartidores);
console.log("\n📦 Pedidos pendientes (SLIM):\n" + slimPedidos);
console.log("\n⚙️  Contexto operación (SLIM):\n" + slimContexto);

console.log(`\nJSON: ${jsonTotal.length} chars (~${Math.round(jsonTotal.length / 4)} tokens)`);
console.log(`SLIM: ${slimTotal} chars (~${Math.round(slimTotal / 4)} tokens)`);
console.log(`Reducción: ${(((jsonTotal.length - slimTotal) / jsonTotal.length) * 100).toFixed(1)}%`);

const fleetTemplate = SlimTemplate.define(`
@template fleet-optimization
@budget 900

Sos un sistema de dispatch inteligente para logística urbana.
Analizás en tiempo real la flota y los pedidos. Respondé en español.
Priorizá: clientes VIP > alta prioridad > SLA en riesgo.

## Estado de la flota
{{data:repartidores}}

## Pedidos pendientes de asignación o en riesgo
{{data:pedidos}}

## Contexto operacional
{{data:contexto}}

## Análisis requerido
1. ALERTAS inmediatas (SLA en riesgo, repartidores demorados)
2. REASIGNACIONES sugeridas: qué pedido a qué repartidor y por qué
3. CARGA DE TRABAJO: algún repartidor sobrecargado o subutilizado
4. Impacto del incidente de tráfico en rutas actuales
`);

const { text, tokenCount } = fleetTemplate.render({
  data: { repartidores, pedidos: pedidos_pendientes, contexto: contexto_operacion },
});

const dispatchSchema = SlimSchema.define({
  alertas:        { type: "array",  required: true  },
  reasignaciones: { type: "array",  required: true  },
  en_riesgo_sla:  { type: "number", required: true  },
  accion_urgente: { type: "string", required: true  },
});

const dispatchSimulado = {
  alertas: [
    "R06 (Mariana) demorada 60min — PED-2843 (VIP, Palermo, SLA 25min) EN RIESGO CRÍTICO",
    "PED-2841 sin asignar — cliente VIP, SLA 30min, Palermo — asignar ya",
  ],
  reasignaciones: [
    "PED-2843 → R01 (Diego, Palermo, libre en 25min) — reasignar de R06",
    "PED-2841 → R01 (Diego) — mismo repartidor, misma zona, optimiza ruta",
    "PED-2844 → R03 (Carlos, Belgrano, auto — puede cargar 2.1kg)",
    "PED-2847 → R07 (Javier, San Telmo, libre ahora)",
    "PED-2846 → R04 (Laura, libre en 15min, Villa Urquiza)",
  ],
  en_riesgo_sla: 2,
  accion_urgente: "Contactar R06 para ETA real. Reasignar PED-2843 a R01 inmediatamente.",
};

const validacion = slimParse(dispatchSimulado, dispatchSchema, "strict");
console.log("\n══════════════════════════════════════════");
console.log("  Decisiones de dispatch (simuladas)");
console.log("══════════════════════════════════════════");
console.log(`Schema OK        : ${validacion.ok ? "✅" : "❌"}`);
console.log(`Pedidos en riesgo: ${dispatchSimulado.en_riesgo_sla}`);
console.log(`\n🚨 ALERTAS:`);
dispatchSimulado.alertas.forEach(a => console.log(`  • ${a}`));
console.log(`\n🔄 REASIGNACIONES:`);
dispatchSimulado.reasignaciones.forEach(r => console.log(`  • ${r}`));
console.log(`\n⚡ ACCIÓN URGENTE: ${dispatchSimulado.accion_urgente}`);
console.log(`\nPrompt tokens: ${tokenCount}`);
