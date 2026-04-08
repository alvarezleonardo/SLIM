"""
SLIM — Screening de CVs para Recursos Humanos
Author: Leonardo Alvarez

Caso de uso: un sistema de RRHH manda múltiples CVs + los requisitos del puesto
a un LLM para obtener un ranking inicial con justificación antes del filtro humano.

El volumen de datos de 5 CVs en SLIM cabe en ~350 tokens vs ~900 en JSON.
Permite procesar más candidatos por batch dentro del mismo contexto.

Run: python examples/hr-screening.py
Requires: pip install slim-format
"""

import json
from slim import encode, SlimSchema

# ─── Puesto a cubrir ──────────────────────────────────────────────────────────

puesto = {
    "titulo": "Backend Developer Senior",
    "area": "Ingeniería de Producto",
    "modalidad": "híbrido",
    "seniority": "senior",
    "requisitos_excluyentes": ["Python o Node.js 4+ años", "PostgreSQL", "APIs REST"],
    "requisitos_deseables":   ["Kubernetes", "AWS", "experiencia en fintech"],
    "idiomas": {"ingles": "avanzado"},
    "rango_salarial_usd": {"min": 3500, "max": 5000},
    "inicio": "inmediato",
}

# ─── Candidatos ───────────────────────────────────────────────────────────────

candidatos = [
    {
        "id": "CV-001",
        "nombre": "Facundo Ibáñez",
        "años_exp": 6,
        "stack_principal": ["Python", "FastAPI", "PostgreSQL", "Redis"],
        "stack_secundario": ["Docker", "AWS Lambda", "Terraform"],
        "industrias": ["fintech", "e-commerce"],
        "ingles": "avanzado",
        "pretension_usd": 4500,
        "disponibilidad": "inmediata",
        "logros": [
            "Redujo latencia de API crítica de 800ms a 120ms",
            "Lideró migración de monolito a microservicios (equipo de 5)",
        ],
    },
    {
        "id": "CV-002",
        "nombre": "Sofía Castillo",
        "años_exp": 4,
        "stack_principal": ["Node.js", "TypeScript", "MySQL"],
        "stack_secundario": ["React", "GraphQL", "Heroku"],
        "industrias": ["agtech", "SaaS"],
        "ingles": "intermedio",
        "pretension_usd": 3200,
        "disponibilidad": "30 días",
        "logros": [
            "Desarrolló API de integración con 15 ERPs distintos",
            "Implementó sistema de notificaciones en tiempo real (40k usuarios)",
        ],
    },
    {
        "id": "CV-003",
        "nombre": "Martín Ferreyra",
        "años_exp": 8,
        "stack_principal": ["Java", "Spring Boot", "Oracle"],
        "stack_secundario": ["Python (básico)", "AWS EC2", "Jenkins"],
        "industrias": ["banca", "seguros"],
        "ingles": "avanzado",
        "pretension_usd": 5500,
        "disponibilidad": "60 días",
        "logros": [
            "Arquitecto principal de core bancario procesando 2M transacciones/día",
            "8 años en el mismo banco — profundo conocimiento de sistemas legacy",
        ],
    },
    {
        "id": "CV-004",
        "nombre": "Luciana Méndez",
        "años_exp": 5,
        "stack_principal": ["Python", "Django", "PostgreSQL", "Kubernetes"],
        "stack_secundario": ["AWS", "Celery", "ElasticSearch"],
        "industrias": ["healthtech", "fintech"],
        "ingles": "avanzado",
        "pretension_usd": 4200,
        "disponibilidad": "inmediata",
        "logros": [
            "Diseñó arquitectura multi-tenant para SaaS regulado (HIPAA)",
            "Certificación AWS Solutions Architect",
            "Speaker en PyCon Argentina 2025",
        ],
    },
    {
        "id": "CV-005",
        "nombre": "Rodrigo Paz",
        "años_exp": 3,
        "stack_principal": ["Node.js", "Express", "MongoDB"],
        "stack_secundario": ["Vue.js", "Firebase"],
        "industrias": ["startups"],
        "ingles": "básico",
        "pretension_usd": 2800,
        "disponibilidad": "inmediata",
        "logros": [
            "Full stack en startup desde cero hasta Serie A",
        ],
    },
]

# ─── Codificar con SLIM ───────────────────────────────────────────────────────

slim_puesto     = encode(puesto)
slim_candidatos = encode(candidatos)

json_puesto     = json.dumps(puesto,      indent=2, ensure_ascii=False)
json_candidatos = json.dumps(candidatos,  indent=2, ensure_ascii=False)

total_slim = len(slim_puesto) + len(slim_candidatos)
total_json = len(json_puesto) + len(json_candidatos)

print("══════════════════════════════════════════")
print("  SLIM — Screening de CVs (RRHH)")
print("══════════════════════════════════════════\n")

print("💼 Puesto (SLIM):")
print(slim_puesto)

print("\n👥 Candidatos (SLIM):")
print(slim_candidatos)

print(f"\nJSON total  : {total_json} chars (~{total_json // 4} tokens)")
print(f"SLIM total  : {total_slim} chars (~{total_slim // 4} tokens)")
print(f"Reducción   : {((total_json - total_slim) / total_json * 100):.1f}%")
print(f"→ Con SLIM podés meter {total_json // total_slim}x más candidatos en el mismo contexto")

# ─── Prompt para el LLM ──────────────────────────────────────────────────────

prompt = f"""Sos un recruiter técnico senior de una empresa de tecnología argentina.
Analizá los CVs y elaborá un ranking para el puesto indicado.
Respondé en español. Sé objetivo y citá datos concretos de cada CV.

## Puesto
{slim_puesto}

## Candidatos
{slim_candidatos}

## Tu tarea
Para cada candidato:
1. Puntaje del 1 al 10 contra los requisitos del puesto
2. Motivo principal a favor
3. Motivo principal en contra
4. Recomendación: AVANZAR / ESPERA / DESCARTAR

Finalmente, ordená el ranking de mayor a menor puntaje.
"""

print("\n══════════════════════════════════════════")
print("  Prompt para el LLM")
print("══════════════════════════════════════════")
print(prompt)
print(f"\n→ Tokens estimados: ~{len(prompt) // 4}")

# ─── Schema de validación ────────────────────────────────────────────────────

evaluacion_schema = SlimSchema.define({
    "candidato_id":   {"type": "string",  "required": True},
    "puntaje":        {"type": "number",  "required": True},
    "a_favor":        {"type": "string",  "required": True},
    "en_contra":      {"type": "string",  "required": True},
    "recomendacion":  {"type": "string",  "required": True,
                       "enum": ["AVANZAR", "ESPERA", "DESCARTAR"]},
})

# Simulamos la evaluación del mejor candidato
evaluacion_top = {
    "candidato_id":   "CV-004",
    "puntaje":        9.2,
    "a_favor":        "Cumple todos los requisitos excluyentes y deseables. Experiencia en fintech y Kubernetes. Disponibilidad inmediata. Dentro del rango salarial.",
    "en_contra":      "Pretensión en el límite superior del rango ($4.200 vs max $5.000 — queda margen mínimo para negociar beneficios).",
    "recomendacion":  "AVANZAR",
}

resultado = evaluacion_schema.validate(evaluacion_top, mode="strict")

print("══════════════════════════════════════════")
print("  Evaluación del candidato top (simulada)")
print("══════════════════════════════════════════")
print(f"Schema válido : {'✅' if resultado.ok else '❌'}")
if resultado.ok:
    d = resultado.data
    print(f"Candidato     : {d['candidato_id']}")
    print(f"Puntaje       : {d['puntaje']}/10")
    print(f"Recomendación : {d['recomendacion']}")
    print(f"A favor       : {d['a_favor']}")
    print(f"En contra     : {d['en_contra']}")
