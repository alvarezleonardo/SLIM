"""
SLIM — Atención al Cliente de Telefónica
Author: Leonardo Alvarez

Caso de uso: un agente de call center usa un LLM para asistirlo en tiempo real
durante la llamada. El sistema le inyecta el perfil del cliente, su plan, consumo
del mes y últimos tickets como contexto.

Con SLIM, el contexto completo del cliente entra en ~200 tokens.
Con JSON pretty-printed serían ~420 tokens. El agente puede atender más llamadas
por hora sin aumentar el costo de la API.

Run: python examples/telecom-support.py
Requires: pip install slim-format
"""

import json
from slim import encode, SlimSchema

# ─── Perfil del cliente ───────────────────────────────────────────────────────

cliente = {
    "id": "CLI-00483921",
    "nombre": "Valentina Suárez",
    "segmento": "premium",
    "antiguedad_años": 7,
    "nps_ultimo": 8,
    "plan": {
        "nombre": "Fibra MAX 1GB + Móvil Ilimitado",
        "precio_mensual": 89.99,
        "vencimiento": "2027-03-15",
        "descuento_fidelidad": "15%",
    },
    "lineas": [
        {"numero": "+54 11 4523-xxxx", "tipo": "principal", "roaming": True},
        {"numero": "+54 11 3847-xxxx", "tipo": "adicional", "roaming": False},
    ],
}

consumo_mes = {
    "periodo": "marzo 2026",
    "datos_gb": {"usado": 712, "total": "ilimitado"},
    "llamadas_min": {"usados": 340, "total": "ilimitado"},
    "sms": {"usados": 12, "total": "ilimitado"},
    "roaming_usd": {"usado": 18.50, "limite": 50.00},
    "factura_actual": 89.99,
    "estado_pago": "al_dia",
}

tickets_recientes = [
    {
        "id": "TKT-77234",
        "fecha": "2026-03-28",
        "tipo": "reclamo",
        "descripcion": "Velocidad de fibra inferior a 800 Mbps en horario nocturno",
        "estado": "resuelto",
        "resolucion": "Técnico realizó ajuste de señal. Velocidad normalizada.",
        "duracion_dias": 2,
    },
    {
        "id": "TKT-74891",
        "fecha": "2026-02-10",
        "tipo": "consulta",
        "descripcion": "Consulta sobre roaming en Brasil — costos y cobertura",
        "estado": "cerrado",
        "resolucion": "Se informaron tarifas y se activó paquete roaming 50 USD.",
        "duracion_dias": 1,
    },
    {
        "id": "TKT-71003",
        "fecha": "2026-01-05",
        "tipo": "reclamo",
        "descripcion": "Cobro duplicado en factura diciembre",
        "estado": "cerrado",
        "resolucion": "Se realizó nota de crédito de $89.99 en siguiente factura.",
        "duracion_dias": 3,
    },
]

# ─── Codificar con SLIM ───────────────────────────────────────────────────────

slim_cliente  = encode(cliente)
slim_consumo  = encode(consumo_mes)
slim_tickets  = encode(tickets_recientes)

json_cliente  = json.dumps(cliente,          indent=2, ensure_ascii=False)
json_consumo  = json.dumps(consumo_mes,      indent=2, ensure_ascii=False)
json_tickets  = json.dumps(tickets_recientes, indent=2, ensure_ascii=False)

print("══════════════════════════════════════════")
print("  SLIM — Atención al Cliente Telefónica  ")
print("══════════════════════════════════════════\n")

print("👤 CLIENTE (SLIM):")
print(slim_cliente)

print("\n📊 CONSUMO DEL MES (SLIM):")
print(slim_consumo)

print("\n🎫 ÚLTIMOS TICKETS (SLIM):")
print(slim_tickets)

total_slim = len(slim_cliente) + len(slim_consumo) + len(slim_tickets)
total_json = len(json_cliente) + len(json_consumo) + len(json_tickets)

print("\n══════════════════════════════════════════")
print("  Comparación de tamaño del contexto")
print("══════════════════════════════════════════")
print(f"JSON total  : {total_json} caracteres  (~{total_json // 4} tokens)")
print(f"SLIM total  : {total_slim} caracteres  (~{total_slim // 4} tokens)")
print(f"Reducción   : {((total_json - total_slim) / total_json * 100):.1f}%")
print(f"Tokens ahorrados por llamada : ~{(total_json - total_slim) // 4}")
print(f"Ahorro con 1.000 llamadas/día: ~{(total_json - total_slim) // 4 * 1000:,} tokens")

# ─── Prompt para el agente ───────────────────────────────────────────────────

contexto_slim = f"""@context tenant=telefonicaar env=produccion
@priority cliente=high consumo=high tickets=medium

{slim_cliente}

{slim_consumo}

{slim_tickets}"""

consulta_agente = "La clienta llama porque vio un cargo de $18.50 de roaming y no recuerda haberlo autorizado."

prompt = f"""Sos un asistente de atención al cliente de Telefónica Argentina.
Tenés el contexto completo del cliente en formato SLIM.
Respondé en español, tono empático y profesional. Máximo 120 palabras.

=== Contexto del cliente ===
{contexto_slim}

=== Consulta del agente ===
{consulta_agente}

=== Tu tarea ===
1. Analizá si el cargo es legítimo según los datos
2. Revisá si hay antecedentes relevantes en los tickets
3. Sugerí al agente cómo responderle a la clienta y qué acción tomar
"""

print("\n══════════════════════════════════════════")
print("  Prompt generado para el agente")
print("══════════════════════════════════════════")
print(prompt)
print(f"\n→ Tokens estimados del prompt: ~{len(prompt) // 4}")

# ─── Schema de validación de acción sugerida ─────────────────────────────────

accion_schema = SlimSchema.define({
    "cargo_legitimo":   {"type": "boolean", "required": True},
    "explicacion":      {"type": "string",  "required": True},
    "accion_sugerida":  {"type": "string",  "required": True,
                         "enum": ["informar", "nota_credito", "escalar", "verificar"]},
    "mensaje_cliente":  {"type": "string",  "required": True},
})

# Simulamos respuesta del LLM (en producción viene del modelo)
respuesta_simulada = {
    "cargo_legitimo":   True,
    "explicacion":      "El cargo de $18.50 USD corresponde al paquete roaming activado en feb-2026 (TKT-74891). La clienta lo solicitó ella misma.",
    "accion_sugerida":  "informar",
    "mensaje_cliente":  "Sra. Suárez, el cargo de $18.50 corresponde al paquete roaming que usted activó en febrero para su viaje. Si gusta le enviamos el detalle por email.",
}

resultado = accion_schema.validate(respuesta_simulada, mode="strict")

print("══════════════════════════════════════════")
print("  Validación de acción sugerida por el LLM")
print("══════════════════════════════════════════")
print(f"Schema válido   : {'✅ SÍ' if resultado.ok else '❌ NO'}")
if resultado.ok:
    d = resultado.data
    print(f"Cargo legítimo  : {'✅ Sí' if d['cargo_legitimo'] else '❌ No'}")
    print(f"Acción          : {d['accion_sugerida'].upper()}")
    print(f"Explicación     : {d['explicacion']}")
    print(f"\nMensaje al cliente:")
    print(f'  "{d["mensaje_cliente"]}"')
