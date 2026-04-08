"""
SLIM — Asistente de Consultorio Médico
Author: Leonardo Alvarez

Caso de uso: un médico clínico accede desde su tablet a la historia clínica del
paciente. El sistema envía al LLM el resumen estructurado para que asista con
alertas de interacción medicamentosa, chequeos preventivos pendientes y
posibles diagnósticos diferenciales según los síntomas de la consulta.

SLIM permite incluir toda la historia clínica relevante en ~250 tokens.
Con JSON serían ~600 tokens — en una consulta de 15 minutos, la velocidad importa.

Run: python examples/medical-assistant.py
Requires: pip install slim-format
AVISO: Este ejemplo es solo demostrativo. No sustituye criterio médico profesional.
"""

import json
from slim import encode, SlimSchema

# ─── Historia clínica ─────────────────────────────────────────────────────────

paciente = {
    "id": "PAC-003847",
    "nombre": "Roberto Villareal",
    "edad": 58,
    "sexo": "M",
    "peso_kg": 84,
    "altura_cm": 172,
    "grupo_sanguineo": "A+",
    "alergias": ["penicilina", "aspirina"],
    "antecedentes": ["HTA", "dislipemia", "tabaquismo ex (dejó 2020)"],
    "antecedentes_familiares": ["padre: IAM a los 62", "hermano: diabetes tipo 2"],
}

medicacion_actual = [
    {"medicamento": "Enalapril",    "dosis": "10mg",  "frecuencia": "1 vez/día",  "desde": "2019-03"},
    {"medicamento": "Atorvastatina","dosis": "20mg",  "frecuencia": "1 vez/noche","desde": "2020-06"},
    {"medicamento": "AAS",          "dosis": "100mg", "frecuencia": "1 vez/día",  "desde": "2020-06"},
]

laboratorio_reciente = {
    "fecha": "2026-02-15",
    "glucemia_mg_dl":     98,
    "colesterol_total":   210,
    "hdl":                42,
    "ldl":                145,
    "trigliceridos":      180,
    "creatinina":         0.9,
    "hemoglobina":        14.2,
    "presion_sistolica":  148,
    "presion_diastolica": 92,
}

consultas_previas = [
    {"fecha": "2026-02-15", "motivo": "Control rutinario",          "conclusion": "HTA no controlada. Se ajustó dosis Enalapril de 5mg a 10mg."},
    {"fecha": "2025-10-08", "motivo": "Dolor precordial atípico",   "conclusion": "ECG y troponinas normales. Descartado SCA. Probable ERGE."},
    {"fecha": "2025-06-20", "motivo": "Control lipídico",           "conclusion": "LDL 162. Se agregó Atorvastatina 20mg."},
]

consulta_hoy = {
    "fecha": "2026-04-08",
    "motivo": "Mareos, cefalea occipital y visión borrosa desde hace 2 días",
    "signos_vitales": {
        "presion": "165/100",
        "fc_lpm": 78,
        "temperatura": 36.5,
        "saturacion_o2": 98,
    },
}

# ─── Codificar con SLIM ───────────────────────────────────────────────────────

slim_paciente  = encode(paciente)
slim_medicacion = encode(medicacion_actual)
slim_lab       = encode(laboratorio_reciente)
slim_previas   = encode(consultas_previas)
slim_hoy       = encode(consulta_hoy)

total_slim = sum(len(x) for x in [slim_paciente, slim_medicacion, slim_lab, slim_previas, slim_hoy])
total_json = len(json.dumps({
    "paciente": paciente, "medicacion": medicacion_actual,
    "laboratorio": laboratorio_reciente, "consultas_previas": consultas_previas,
    "consulta_hoy": consulta_hoy,
}, indent=2, ensure_ascii=False))

print("══════════════════════════════════════════")
print("  SLIM — Asistente de Consultorio Médico")
print("══════════════════════════════════════════\n")

print("🧑 Paciente (SLIM):")
print(slim_paciente)

print("\n💊 Medicación actual (SLIM):")
print(slim_medicacion)

print("\n🔬 Laboratorio (SLIM):")
print(slim_lab)

print("\n📋 Consultas previas (SLIM):")
print(slim_previas)

print("\n🩺 Consulta de hoy (SLIM):")
print(slim_hoy)

print(f"\nJSON total  : {total_json} chars (~{total_json // 4} tokens)")
print(f"SLIM total  : {total_slim} chars (~{total_slim // 4} tokens)")
print(f"Reducción   : {((total_json - total_slim) / total_json * 100):.1f}%")

# ─── Prompt para el LLM ──────────────────────────────────────────────────────

prompt = f"""Sos un sistema de apoyo clínico (DSS) para médicos de cabecera.
Asistís al médico con información estructurada — NO tomás decisiones clínicas,
solo organizás y alertás. El médico tiene la responsabilidad final.
Respondé en español, de forma concisa y estructurada.

## Paciente
{slim_paciente}

## Medicación actual
{slim_medicacion}

## Último laboratorio (2026-02-15)
{slim_lab}

## Consultas anteriores
{slim_previas}

## Consulta de hoy
{slim_hoy}

## Análisis requerido
1. ALERTAS INMEDIATAS: alergias, interacciones medicamentosas con síntomas actuales
2. CONTEXTO RELEVANTE: qué de la historia clínica es pertinente para los síntomas de hoy
3. CHEQUEOS PENDIENTES: screenings o controles que correspondan por edad/sexo/antecedentes
4. NOTA: recordar al médico que la decisión clínica es exclusivamente suya
"""

print("\n══════════════════════════════════════════")
print("  Prompt generado para el médico")
print("══════════════════════════════════════════")
print(prompt)
print(f"\n→ Tokens estimados: ~{len(prompt) // 4}")

# ─── Schema de validación ────────────────────────────────────────────────────

alerta_schema = SlimSchema.define({
    "nivel":      {"type": "string", "required": True, "enum": ["info", "precaucion", "alerta"]},
    "categoria":  {"type": "string", "required": True},
    "detalle":    {"type": "string", "required": True},
})

alerta_simulada = {
    "nivel":     "alerta",
    "categoria": "HTA no controlada + síntomas neurológicos",
    "detalle":   "PA 165/100 con cefalea occipital y visión borrosa. Combinación sugestiva de urgencia hipertensiva. PA subió respecto al control de febrero (148/92) a pesar de ajuste de dosis. Verificar adhesión al tratamiento.",
}

resultado = alerta_schema.validate(alerta_simulada, mode="strict")

print("══════════════════════════════════════════")
print("  Alerta principal generada (simulada)")
print("══════════════════════════════════════════")
print(f"Schema válido : {'✅' if resultado.ok else '❌'}")
if resultado.ok:
    d = resultado.data
    nivel_icon = {"info": "ℹ️", "precaucion": "⚠️", "alerta": "🚨"}.get(d["nivel"], "")
    print(f"{nivel_icon} [{d['nivel'].upper()}] {d['categoria']}")
    print(f"   {d['detalle']}")
    print("\n⚕️  Recordatorio: la decisión clínica corresponde exclusivamente al médico tratante.")
