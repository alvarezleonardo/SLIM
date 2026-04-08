"""
SLIM — E-commerce: Recomendaciones Personalizadas
Author: Leonardo Alvarez

Caso de uso: un e-commerce envía al LLM el historial de compras del usuario,
sus preferencias y el catálogo disponible para generar recomendaciones
personalizadas con justificación en lenguaje natural.

Con SLIM el perfil completo del usuario + catálogo de 10 productos caben
en ~280 tokens vs ~680 en JSON. Permite mayor personalización por llamada.

Run: python examples/ecommerce-recommendations.py
Requires: pip install slim-format
"""

import json
from slim import encode, SlimSchema

# ─── Perfil del usuario ───────────────────────────────────────────────────────

usuario = {
    "id": "USR-904821",
    "nombre": "Camila",
    "edad": 32,
    "ciudad": "Rosario",
    "segmento": "compradora_frecuente",
    "compras_ultimos_6_meses": 14,
    "ticket_promedio_ars": 18500,
    "categorias_favoritas": ["tecnología", "hogar", "deportes"],
    "marcas_preferidas": ["Samsung", "Xiaomi", "Bticino"],
    "ultima_visita": "hoy",
    "carrito_abandonado": ["auriculares inalámbricos", "soporte notebook"],
}

historial_compras = [
    {"producto": "Notebook Lenovo IdeaPad",    "categoria": "tecnología", "precio_ars": 420000, "meses_atras": 6, "rating": 5},
    {"producto": "Robot de cocina Moulinex",   "categoria": "hogar",      "precio_ars": 85000,  "meses_atras": 4, "rating": 4},
    {"producto": "Zapatillas Nike running",    "categoria": "deportes",   "precio_ars": 62000,  "meses_atras": 3, "rating": 5},
    {"producto": "Smartwatch Samsung Galaxy",  "categoria": "tecnología", "precio_ars": 95000,  "meses_atras": 2, "rating": 4},
    {"producto": "Mat yoga antideslizante",    "categoria": "deportes",   "precio_ars": 8500,   "meses_atras": 1, "rating": 5},
    {"producto": "Parlante Bluetooth JBL",     "categoria": "tecnología", "precio_ars": 38000,  "meses_atras": 1, "rating": 4},
]

catalogo_disponible = [
    {"id": "P001", "nombre": "Auriculares Sony WH-1000XM5",       "categoria": "tecnología", "precio_ars": 145000, "stock": True,  "descuento": "15%", "rating_promedio": 4.8, "compatibilidad_samsung": True},
    {"id": "P002", "nombre": "Soporte notebook regulable aluminio","categoria": "accesorios", "precio_ars": 22000,  "stock": True,  "descuento": None,  "rating_promedio": 4.6, "compatibilidad_samsung": False},
    {"id": "P003", "nombre": "Licuadora Oster 3 velocidades",     "categoria": "hogar",      "precio_ars": 35000,  "stock": True,  "descuento": "20%", "rating_promedio": 4.2, "compatibilidad_samsung": False},
    {"id": "P004", "nombre": "Xiaomi Mi Band 8 pulsera fitness",  "categoria": "tecnología", "precio_ars": 28000,  "stock": True,  "descuento": None,  "rating_promedio": 4.5, "compatibilidad_samsung": True},
    {"id": "P005", "nombre": "Mochila running impermeable 20L",   "categoria": "deportes",   "precio_ars": 18500,  "stock": True,  "descuento": "10%", "rating_promedio": 4.7, "compatibilidad_samsung": False},
    {"id": "P006", "nombre": "Lámpara escritorio LED regulable",  "categoria": "hogar",      "precio_ars": 12000,  "stock": False, "descuento": None,  "rating_promedio": 4.3, "compatibilidad_samsung": False},
    {"id": "P007", "nombre": "Teclado mecánico Logitech wireless","categoria": "tecnología", "precio_ars": 68000,  "stock": True,  "descuento": None,  "rating_promedio": 4.9, "compatibilidad_samsung": False},
    {"id": "P008", "nombre": "Rodillo foam massager deportivo",   "categoria": "deportes",   "precio_ars": 9500,   "stock": True,  "descuento": None,  "rating_promedio": 4.4, "compatibilidad_samsung": False},
    {"id": "P009", "nombre": "Cargador inalámbrico Samsung 15W",  "categoria": "tecnología", "precio_ars": 15000,  "stock": True,  "descuento": "25%", "rating_promedio": 4.6, "compatibilidad_samsung": True},
    {"id": "P010", "nombre": "Cafetera espresso Philips",         "categoria": "hogar",      "precio_ars": 95000,  "stock": True,  "descuento": None,  "rating_promedio": 4.5, "compatibilidad_samsung": False},
]

# ─── Codificar con SLIM ───────────────────────────────────────────────────────

slim_usuario   = encode(usuario)
slim_historial = encode(historial_compras)
slim_catalogo  = encode(catalogo_disponible)

total_slim = len(slim_usuario) + len(slim_historial) + len(slim_catalogo)
total_json = len(json.dumps({
    "usuario": usuario, "historial": historial_compras, "catalogo": catalogo_disponible
}, indent=2, ensure_ascii=False))

print("══════════════════════════════════════════")
print("  SLIM — E-commerce: Recomendaciones")
print("══════════════════════════════════════════\n")

print("👤 Usuario (SLIM):")
print(slim_usuario)
print("\n🛒 Historial de compras (SLIM):")
print(slim_historial)
print("\n📦 Catálogo disponible (SLIM):")
print(slim_catalogo)

print(f"\nJSON total  : {total_json} chars (~{total_json // 4} tokens)")
print(f"SLIM total  : {total_slim} chars (~{total_slim // 4} tokens)")
print(f"Reducción   : {((total_json - total_slim) / total_json * 100):.1f}%")

# ─── Prompt para el LLM ──────────────────────────────────────────────────────

prompt = f"""Sos el motor de recomendaciones de un e-commerce argentino.
Conocés el historial y perfil del usuario. Generás recomendaciones personalizadas
que se sientan como sugerencias de un amigo que te conoce, no publicidad genérica.
Respondé en español, tono amigable y directo.

## Perfil del usuario
{slim_usuario}

## Historial de compras
{slim_historial}

## Catálogo disponible hoy
{slim_catalogo}

## Tu tarea
Seleccioná los top 4 productos a recomendar para Camila.
Para cada uno:
- Por qué es ideal para ella (conectalo con su historial o perfil)
- Si hay descuento, mencionarlo
- Si está sin stock, no lo incluyas
Priorizar: productos del carrito abandonado > complementos de compras recientes > descubrimiento.
"""

print("\n══════════════════════════════════════════")
print("  Prompt generado para el LLM")
print("══════════════════════════════════════════")
print(prompt)
print(f"\n→ Tokens estimados: ~{len(prompt) // 4}")

# ─── Schema de validación ────────────────────────────────────────────────────

recomendacion_schema = SlimSchema.define({
    "producto_id":  {"type": "string",  "required": True},
    "posicion":     {"type": "integer", "required": True},
    "razon":        {"type": "string",  "required": True},
    "descuento":    {"type": "string",  "required": False},
    "urgencia":     {"type": "string",  "required": False,
                     "enum": ["alta", "media", "baja"]},
})

top_recomendacion = {
    "producto_id": "P001",
    "posicion":    1,
    "razon":       "Estaba en tu carrito y tiene 15% de descuento hoy. Compatible con tu Galaxy Watch. Con tu notebook y el parlante JBL que compraste, completa un setup de trabajo y entretenimiento premium.",
    "descuento":   "15% OFF — hoy solamente",
    "urgencia":    "alta",
}

resultado = recomendacion_schema.validate(top_recomendacion, mode="strict")

print("══════════════════════════════════════════")
print("  Top recomendación generada (simulada)")
print("══════════════════════════════════════════")
print(f"Schema válido : {'✅' if resultado.ok else '❌'}")
if resultado.ok:
    d = resultado.data
    print(f"Posición      : #{d['posicion']}")
    print(f"Producto      : {d['producto_id']}")
    print(f"Urgencia      : {d.get('urgencia', 'media').upper()}")
    print(f"Descuento     : {d.get('descuento', 'Sin descuento')}")
    print(f"Razón         : {d['razon']}")
