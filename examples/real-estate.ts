/**
 * SLIM — Inmobiliaria: Match Comprador-Propiedad
 * Author: Leonardo Alvarez
 *
 * Caso de uso: un agente inmobiliario carga el perfil del comprador y el sistema
 * le genera un ranking de las propiedades más compatibles con justificación,
 * ordenadas por match con sus prioridades reales (no solo precio).
 *
 * Con SLIM el catálogo de 8 propiedades + perfil del comprador caben en ~320 tokens.
 * Con JSON serían ~780 tokens.
 *
 * Run: npx tsx examples/real-estate.ts
 */

import { encode, SlimTemplate, SlimSchema, slimParse } from "@slim-format/core";

const comprador = {
  nombre: "Familia Herrera-Soto",
  presupuesto_usd: { min: 120000, max: 160000 },
  tipo_busqueda: "compra",
  prioridades: ["escuelas cercanas", "seguridad", "espacio para home office", "luminosidad"],
  composicion_familiar: "pareja + 2 hijos (8 y 11 años)",
  movilidad: "tienen auto, no dependen de transporte público",
  zona_preferida: ["Palermo", "Caballito", "Villa Crespo", "Almagro"],
  superficie_min_m2: 70,
  ambientes_min: 3,
  imprescindible: ["cochera o posibilidad de alquilarla cerca", "no PH ni planta baja"],
  descartado: ["zona de alto tráfico", "edificio sin ascensor si es piso 3+"],
};

const propiedades = [
  {
    id: "PROP-001",
    direccion: "Palermo — Thames 1847 4°B",
    tipo: "departamento",
    precio_usd: 148000,
    m2_totales: 82,
    m2_cubiertos: 78,
    ambientes: 3,
    piso: 4,
    ascensor: true,
    cochera: false,
    cochera_cerca: true,
    expensas_ars: 95000,
    antiguedad_años: 12,
    estado: "muy bueno",
    puntos_fuertes: ["luminoso", "barrio tranquilo", "escuelas a 3 cuadras", "home office posible"],
    puntos_debiles: ["sin cochera propia", "expensas altas"],
  },
  {
    id: "PROP-002",
    direccion: "Caballito — Avellaneda 234 2°A",
    tipo: "departamento",
    precio_usd: 125000,
    m2_totales: 68,
    m2_cubiertos: 65,
    ambientes: 3,
    piso: 2,
    ascensor: true,
    cochera: true,
    cochera_cerca: true,
    expensas_ars: 62000,
    antiguedad_años: 25,
    estado: "bueno",
    puntos_fuertes: ["cochera incluida", "expensas bajas", "zona familiar", "precio conveniente"],
    puntos_debiles: ["superficie justa para 4 personas", "antigüedad requiere refacciones menores"],
  },
  {
    id: "PROP-003",
    direccion: "Villa Crespo — Corrientes 5412 8°C",
    tipo: "departamento",
    precio_usd: 157000,
    m2_totales: 90,
    m2_cubiertos: 85,
    ambientes: 4,
    piso: 8,
    ascensor: true,
    cochera: false,
    cochera_cerca: false,
    expensas_ars: 118000,
    antiguedad_años: 5,
    estado: "excelente",
    puntos_fuertes: ["4 ambientes", "moderno", "vistas", "home office dedicado"],
    puntos_debiles: ["Av. Corrientes — tráfico y ruido", "sin cochera ni posibilidad", "expensas muy altas"],
  },
  {
    id: "PROP-004",
    direccion: "Almagro — Humahuaca 3521 1°B",
    tipo: "PH",
    precio_usd: 118000,
    m2_totales: 95,
    m2_cubiertos: 80,
    ambientes: 4,
    piso: 1,
    ascensor: false,
    cochera: false,
    cochera_cerca: true,
    expensas_ars: 35000,
    antiguedad_años: 40,
    estado: "reciclado",
    puntos_fuertes: ["superficie generosa", "patio", "expensas muy bajas"],
    puntos_debiles: ["PH — descartado por el comprador", "planta baja — descartado"],
  },
  {
    id: "PROP-005",
    direccion: "Caballito — Emilio Mitre 892 3°A",
    tipo: "departamento",
    precio_usd: 138000,
    m2_totales: 76,
    m2_cubiertos: 74,
    ambientes: 3,
    piso: 3,
    ascensor: true,
    cochera: false,
    cochera_cerca: true,
    expensas_ars: 72000,
    antiguedad_años: 18,
    estado: "bueno",
    puntos_fuertes: ["barrio tranquilo", "3 escuelas a 5 cuadras", "luminoso", "bien ubicado"],
    puntos_debiles: ["sin cochera propia"],
  },
];

const slimComprador    = encode(comprador);
const slimPropiedades  = encode(propiedades);

const jsonTotal = JSON.stringify({ comprador, propiedades }, null, 2);
const slimTotal = slimComprador.length + slimPropiedades.length;

console.log("══════════════════════════════════════════");
console.log("  SLIM — Inmobiliaria: Match Comprador");
console.log("══════════════════════════════════════════\n");

console.log("🏡 Comprador (SLIM):\n" + slimComprador);
console.log("\n🏢 Propiedades disponibles (SLIM):\n" + slimPropiedades);

console.log(`\nJSON: ${jsonTotal.length} chars (~${Math.round(jsonTotal.length / 4)} tokens)`);
console.log(`SLIM: ${slimTotal} chars (~${Math.round(slimTotal / 4)} tokens)`);
console.log(`Reducción: ${(((jsonTotal.length - slimTotal) / jsonTotal.length) * 100).toFixed(1)}%`);

const matchTemplate = SlimTemplate.define(`
@template match-inmobiliario
@budget 1200

Sos un agente inmobiliario experto en el mercado porteño.
Analizá las propiedades contra el perfil del comprador y generá un ranking.
Respondé en español. Sé honesto — si algo es descartable, decilo claramente.

## Perfil del comprador
{{data:comprador}}

## Propiedades disponibles
{{data:propiedades}}

## Ranking requerido
Para cada propiedad: puntaje de match (1-10), puntos a favor, puntos en contra.
Marcá claramente si alguna propiedad viola requisitos imprescindibles o fue descartada.
Recomendá las top 3 para visitar esta semana y por qué.
`);

const { text, tokenCount } = matchTemplate.render({
  data: { comprador, propiedades },
});

const matchSchema = SlimSchema.define({
  prop_id:       { type: "string",  required: true },
  puntaje:       { type: "number",  required: true },
  recomendada:   { type: "boolean", required: true },
  descartada:    { type: "boolean", required: true },
  razon_principal: { type: "string", required: true },
});

const mejorMatch = {
  prop_id:         "PROP-001",
  puntaje:         8.5,
  recomendada:     true,
  descartada:      false,
  razon_principal: "Mejor balance precio-calidad-ubicación. Palermo, luminoso, escuelas a 3 cuadras, home office posible. La cochera cercana compensa la falta de cochera propia. Dentro del presupuesto.",
};

const validacion = slimParse(mejorMatch, matchSchema, "strict");
console.log("\n══════════════════════════════════════════");
console.log("  Mejor match encontrado (simulado)");
console.log("══════════════════════════════════════════");
console.log(`Schema OK     : ${validacion.ok ? "✅" : "❌"}`);
console.log(`Propiedad     : ${mejorMatch.prop_id}`);
console.log(`Puntaje       : ${mejorMatch.puntaje}/10`);
console.log(`Recomendada   : ${mejorMatch.recomendada ? "✅ Sí" : "❌ No"}`);
console.log(`Descartada    : ${mejorMatch.descartada ? "✅ Sí" : "❌ No"}`);
console.log(`Razón         : ${mejorMatch.razon_principal}`);
console.log(`\nPrompt tokens : ${tokenCount}`);
