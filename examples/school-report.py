"""
SLIM — Reporte Escolar para Padres
Author: Leonardo Alvarez

Caso de uso: el sistema de gestión escolar genera automáticamente un reporte
personalizado por alumno al cierre del trimestre. El LLM recibe notas,
asistencia, observaciones docentes y perfil del alumno para redactar
un reporte que los padres puedan entender fácilmente.

Con SLIM el perfil completo de un alumno cabe en ~220 tokens vs ~540 en JSON.
Un colegio con 300 alumnos ahorra ~96.000 tokens por generación de reportes.

Run: python examples/school-report.py
Requires: pip install slim-format
"""

import json
from slim import encode, SlimSchema

# ─── Perfil del alumno ────────────────────────────────────────────────────────

alumno = {
    "nombre": "Valentín Acosta",
    "grado": "6° B",
    "edad": 11,
    "turno": "mañana",
    "tutor": "Sra. Acosta, Marcela",
    "trimestre": "1° trimestre 2026",
    "periodo": "marzo — mayo 2026",
}

notas = [
    {"materia": "Matemática",        "nota": 7.5, "concepto": "bueno",         "tendencia": "sube"},
    {"materia": "Lengua",            "nota": 9.0, "concepto": "muy bueno",     "tendencia": "estable"},
    {"materia": "Ciencias Naturales","nota": 8.5, "concepto": "muy bueno",     "tendencia": "sube"},
    {"materia": "Ciencias Sociales", "nota": 8.0, "concepto": "bueno",         "tendencia": "estable"},
    {"materia": "Inglés",            "nota": 6.0, "concepto": "regular",       "tendencia": "baja"},
    {"materia": "Ed. Física",        "nota": 9.5, "concepto": "sobresaliente", "tendencia": "estable"},
    {"materia": "Música",            "nota": 9.0, "concepto": "muy bueno",     "tendencia": "estable"},
    {"materia": "Plástica",          "nota": 8.0, "concepto": "bueno",         "tendencia": "estable"},
]

asistencia = {
    "dias_clase": 52,
    "presentes": 47,
    "ausentes_justificados": 3,
    "ausentes_sin_justificar": 2,
    "llegadas_tarde": 4,
    "porcentaje_asistencia": 90.4,
}

observaciones_docentes = [
    {
        "docente": "Lic. Pereira (Matemática)",
        "observacion": "Valentín mejoró notablemente en operaciones con fracciones. Aún le cuesta la resolución de problemas con enunciados complejos. Se recomienda práctica en casa con situaciones cotidianas.",
    },
    {
        "docente": "Prof. Sánchez (Inglés)",
        "observacion": "Dificultades en comprensión oral y producción escrita. Asiste con irregularidad a las clases de apoyo. Se sugiere fuertemente retomar las clases de apoyo los martes.",
    },
    {
        "docente": "Maestra Grado — Lic. Romero",
        "observacion": "Valentín es un alumno participativo y con buena actitud. Muestra liderazgo en trabajos grupales. En las materias donde le cuesta más, a veces se frustra. Trabajamos en estrategias de regulación emocional.",
    },
]

logros_trimestre = [
    "Seleccionado para el equipo de fútbol del colegio",
    "Primer puesto en el concurso de ciencias del grado",
    "Mejoró 1,5 puntos en Matemática respecto al trimestre anterior",
]

# ─── Codificar con SLIM ───────────────────────────────────────────────────────

slim_alumno      = encode(alumno)
slim_notas       = encode(notas)
slim_asistencia  = encode(asistencia)
slim_obs         = encode(observaciones_docentes)
slim_logros      = encode(logros_trimestre)

total_slim = sum(len(x) for x in [slim_alumno, slim_notas, slim_asistencia, slim_obs, slim_logros])
total_json = len(json.dumps({
    "alumno": alumno, "notas": notas, "asistencia": asistencia,
    "observaciones": observaciones_docentes, "logros": logros_trimestre,
}, indent=2, ensure_ascii=False))

print("══════════════════════════════════════════")
print("  SLIM — Reporte Escolar para Padres")
print("══════════════════════════════════════════\n")

print("🧒 Alumno (SLIM):")
print(slim_alumno)
print("\n📊 Notas (SLIM):")
print(slim_notas)
print("\n📅 Asistencia (SLIM):")
print(slim_asistencia)
print("\n💬 Observaciones (SLIM):")
print(slim_obs)
print("\n🏆 Logros (SLIM):")
print(slim_logros)

print(f"\nJSON total  : {total_json} chars (~{total_json // 4} tokens)")
print(f"SLIM total  : {total_slim} chars (~{total_slim // 4} tokens)")
print(f"Reducción   : {((total_json - total_slim) / total_json * 100):.1f}%")
print(f"→ 300 alumnos: ahorro de ~{((total_json - total_slim) // 4) * 300:,} tokens por trimestre")

# ─── Prompt para el LLM ──────────────────────────────────────────────────────

prompt = f"""Sos el sistema de comunicación académica de una escuela primaria argentina.
Redactás reportes trimestrales para padres con tono cálido, claro y constructivo.
Evitá tecnicismos. Los padres deben entender qué está bien, qué mejorar y cómo ayudar.

## Datos del alumno
{slim_alumno}

## Notas del trimestre
{slim_notas}

## Asistencia
{slim_asistencia}

## Observaciones de los docentes
{slim_obs}

## Logros del trimestre
{slim_logros}

## Reporte requerido
Redactá un reporte trimestral de 200-250 palabras dirigido a los padres/tutores.
Estructura: saludo → resumen académico → asistencia → observaciones relevantes →
logros → área de mejora prioritaria con sugerencia concreta → cierre positivo.
"""

print("\n══════════════════════════════════════════")
print("  Prompt generado para el LLM")
print("══════════════════════════════════════════")
print(prompt)
print(f"\n→ Tokens estimados: ~{len(prompt) // 4}")

# ─── Schema del reporte generado ─────────────────────────────────────────────

reporte_schema = SlimSchema.define({
    "promedio_general":     {"type": "number",  "required": True},
    "materia_destacada":    {"type": "string",  "required": True},
    "materia_a_reforzar":   {"type": "string",  "required": True},
    "asistencia_ok":        {"type": "boolean", "required": True},
    "recomendacion_padres": {"type": "string",  "required": True},
    "tono_general":         {"type": "string",  "required": True,
                             "enum": ["muy_positivo", "positivo", "neutro", "preocupante"]},
})

reporte_simulado = {
    "promedio_general":     8.1,
    "materia_destacada":    "Ed. Física y Lengua",
    "materia_a_reforzar":   "Inglés",
    "asistencia_ok":        True,
    "recomendacion_padres": "Retomar clases de apoyo de Inglés los martes. Acompañar con 15 minutos diarios de práctica de comprensión lectora en inglés (videos, libros).",
    "tono_general":         "positivo",
}

resultado = reporte_schema.validate(reporte_simulado, mode="strict")

print("══════════════════════════════════════════")
print("  Resumen del reporte (simulado)")
print("══════════════════════════════════════════")
print(f"Schema válido       : {'✅' if resultado.ok else '❌'}")
if resultado.ok:
    d = resultado.data
    print(f"Promedio general    : {d['promedio_general']}/10")
    print(f"Materia destacada   : {d['materia_destacada']}")
    print(f"A reforzar          : {d['materia_a_reforzar']}")
    print(f"Asistencia OK       : {'✅' if d['asistencia_ok'] else '⚠️'}")
    print(f"Tono general        : {d['tono_general']}")
    print(f"Recomendación       : {d['recomendacion_padres']}")
