"""Genera supabase/seed.sql con la biblioteca de 155 ejercicios y los accesorios.

Uso: python3 tools/gen_seed.py
Editar las listas de abajo para sumar o modificar ejercicios y volver a ejecutar.
"""
import re
import unicodedata
from pathlib import Path

# (nombre, alias, zona, implemento)
LIBRARY = {
    "halterofilia": [
        ("Snatch", "", "cuerpo_completo", "Barra"),
        ("Power snatch", "", "cuerpo_completo", "Barra o mancuerna"),
        ("Hang power snatch", "", "cuerpo_completo", "Barra o mancuerna"),
        ("Squat snatch", "", "cuerpo_completo", "Barra"),
        ("Muscle snatch", "", "hombros", "Barra"),
        ("Hang muscle snatch", "", "hombros", "Barra o mancuerna"),
        ("Snatch deadlift", "", "espalda", "Barra"),
        ("Snatch high pull", "", "espalda", "Barra"),
        ("Snatch balance", "", "piernas", "Barra"),
        ("Overhead squat", "OHS", "piernas", "Barra"),
        ("Clean", "", "cuerpo_completo", "Barra"),
        ("Power clean", "", "cuerpo_completo", "Barra"),
        ("Hang power clean", "", "cuerpo_completo", "Barra o mancuerna"),
        ("Hang clean", "", "cuerpo_completo", "Barra"),
        ("Squat clean", "", "cuerpo_completo", "Barra"),
        ("Hang muscle clean", "", "hombros", "Barra"),
        ("Clean deadlift", "", "espalda", "Barra"),
        ("Clean pull", "", "espalda", "Barra"),
        ("Clean and jerk", "C&J", "cuerpo_completo", "Barra"),
        ("Push jerk", "", "hombros", "Barra"),
        ("Split jerk", "", "hombros", "Barra"),
        ("Push press", "", "hombros", "Barra o mancuerna"),
        ("Shoulder press", "Strict press", "hombros", "Barra o mancuerna"),
        ("Thruster", "", "cuerpo_completo", "Barra o mancuerna"),
        ("Cluster", "", "cuerpo_completo", "Barra"),
        ("Sumo deadlift high pull", "SDHP", "cuerpo_completo", "Barra o kettlebell"),
    ],
    "fuerza": [
        ("Back squat", "", "piernas", "Barra"),
        ("Front squat", "", "piernas", "Barra"),
        ("Back rack lunge", "", "piernas", "Barra"),
        ("Front rack lunge", "", "piernas", "Barra"),
        ("Deadlift", "Peso muerto", "espalda", "Barra"),
        ("Bent over row", "", "espalda", "Barra"),
        ("Sumo deadlift", "", "cadera_gluteos", "Barra"),
        ("Romanian deadlift", "RDL", "cadera_gluteos", "Barra o mancuerna"),
        ("Good morning", "", "cadera_gluteos", "Barra"),
        ("Hip thrust", "", "cadera_gluteos", "Barra"),
        ("Bench press", "Press de banca", "pecho", "Barra"),
    ],
    "gimnastico": [
        ("Strict pull up", "Dominada estricta", "espalda", "Barra fija"),
        ("Kipping pull up", "", "espalda", "Barra fija"),
        ("Butterfly pull up", "", "espalda", "Barra fija"),
        ("Chin up", "", "espalda", "Barra fija"),
        ("Chest to bar", "C2B", "espalda", "Barra fija"),
        ("Weighted pull up", "Pull up con peso", "espalda", "Barra fija + peso"),
        ("Ring row", "", "espalda", "Anillas"),
        ("Supinated ring row", "", "espalda", "Anillas"),
        ("Rope climb", "Trepa de cuerda", "espalda", "Cuerda"),
        ("Legless rope climb", "", "espalda", "Cuerda"),
        ("Bar muscle up", "", "cuerpo_completo", "Barra fija"),
        ("Ring muscle up", "", "cuerpo_completo", "Anillas"),
        ("Push up", "Flexión", "pecho", "Ninguno"),
        ("Knee push up", "Flexión de rodillas", "pecho", "Ninguno"),
        ("Hand release push up", "", "pecho", "Ninguno"),
        ("Strict handstand push up", "HSPU", "hombros", "Pared"),
        ("Kipping handstand push up", "", "hombros", "Pared"),
        ("Pike push up", "", "hombros", "Cajón opcional"),
        ("Handstand walk", "", "hombros", "Ninguno"),
        ("Wall walk", "", "hombros", "Pared"),
        ("Shoulder taps", "", "hombros", "Ninguno"),
        ("Ring dip", "", "brazos", "Anillas"),
        ("Bar dip", "", "brazos", "Paralelas"),
        ("Bench dip", "", "brazos", "Banco o cajón"),
        ("Air squat", "Sentadilla", "piernas", "Ninguno"),
        ("Pistol", "", "piernas", "Ninguno"),
        ("Lunge", "Zancada", "piernas", "Ninguno"),
        ("Reverse lunge", "", "piernas", "Ninguno"),
        ("Walking lunge", "", "piernas", "Ninguno"),
        ("Jump squat", "", "piernas", "Ninguno"),
        ("Box jump", "", "piernas", "Cajón"),
        ("Box jump over", "", "piernas", "Cajón"),
        ("Step up", "", "piernas", "Cajón"),
        ("Burpee", "", "cuerpo_completo", "Ninguno"),
        ("Fast burpee", "Fast burpee con apoyo", "cuerpo_completo", "Ninguno"),
        ("Burpee over bar", "", "cuerpo_completo", "Barra"),
        ("Inch worm", "", "cuerpo_completo", "Ninguno"),
        ("Bear crawl", "", "cuerpo_completo", "Ninguno"),
    ],
    "core": [
        ("Sit up", "Abdominal", "abdomen", "AbMat"),
        ("V sit up", "", "abdomen", "Ninguno"),
        ("Alternating V sit up", "", "abdomen", "Ninguno"),
        ("GHD sit up", "", "abdomen", "GHD"),
        ("Toes to bar", "T2B", "abdomen", "Barra fija"),
        ("Knees to elbows", "K2E", "abdomen", "Barra fija"),
        ("Hanging knee raise", "", "abdomen", "Barra fija"),
        ("Scissor kicks", "", "abdomen", "Ninguno"),
        ("Flutter kicks", "", "abdomen", "Ninguno"),
        ("Hollow rock", "", "abdomen", "Ninguno"),
        ("Hollow hold", "", "abdomen", "Ninguno"),
        ("Bent hollow hold", "", "abdomen", "Ninguno"),
        ("Plank", "Plancha", "abdomen", "Ninguno"),
        ("Side plank", "Plancha lateral", "abdomen", "Ninguno"),
        ("Russian twist", "", "abdomen", "Balón opcional"),
        ("Mountain climbers", "Escaladores", "abdomen", "Ninguno"),
        ("Dead bug", "", "abdomen", "Ninguno"),
        ("L-sit", "", "abdomen", "Paralelas"),
        ("Superman", "", "espalda", "Ninguno"),
        ("Back extension", "", "espalda", "GHD"),
    ],
    "monoestructural": [
        ("Run", "Carrera", "cardio", "Ninguno"),
        ("Shuttle run", "", "cardio", "Ninguno"),
        ("Row", "Remo", "cardio", "Remo"),
        ("Bike", "Assault bike", "cardio", "Assault o echo bike"),
        ("Ski erg", "", "cardio", "Ski erg"),
        ("Double unders", "DU", "cardio", "Cuerda"),
        ("Single unders", "Saltos sencillos", "cardio", "Cuerda"),
        ("Jumping jacks", "Payasos", "cardio", "Ninguno"),
        ("Skipping", "", "cardio", "Ninguno"),
    ],
    "kettlebell": [
        ("KB swing", "Swing ruso", "cadera_gluteos", "Kettlebell"),
        ("American KB swing", "", "cuerpo_completo", "Kettlebell"),
        ("KB deadlift", "", "cadera_gluteos", "Kettlebell"),
        ("Goblet squat", "", "piernas", "Kettlebell"),
        ("KB clean", "", "cuerpo_completo", "Kettlebell"),
        ("KB snatch", "", "cuerpo_completo", "Kettlebell"),
        ("KB press", "", "hombros", "Kettlebell"),
        ("Turkish get up", "TGU", "cuerpo_completo", "Kettlebell"),
    ],
    "mancuerna": [
        ("DB snatch", "", "cuerpo_completo", "Mancuerna"),
        ("DB clean", "", "cuerpo_completo", "Mancuerna"),
        ("DB clean and jerk", "", "cuerpo_completo", "Mancuerna"),
        ("Devil press", "", "cuerpo_completo", "Mancuerna"),
        ("Man maker", "", "cuerpo_completo", "Mancuerna"),
        ("Farmer carry", "", "cuerpo_completo", "Mancuerna o kettlebell"),
        ("One arm DB farmer carry", "", "abdomen", "Mancuerna"),
        ("DB lunge", "", "piernas", "Mancuerna"),
        ("DB overhead walking lunge", "", "piernas", "Mancuerna"),
        ("DB step up", "", "piernas", "Mancuerna + cajón"),
        ("DB box step over", "", "piernas", "Mancuerna + cajón"),
        ("DB row", "", "espalda", "Mancuerna"),
        ("Renegade row", "", "espalda", "Mancuerna"),
        ("DB bench press", "", "pecho", "Mancuerna"),
        ("DB curl", "", "brazos", "Mancuerna"),
    ],
    "balon_otros": [
        ("Wall ball", "", "cuerpo_completo", "Balón medicinal"),
        ("Ball clean", "", "cuerpo_completo", "Balón medicinal o slam ball"),
        ("Ball slam", "", "cuerpo_completo", "Slam ball"),
        ("Sandbag clean", "", "cuerpo_completo", "Sandbag"),
        ("Sandbag carry", "", "cuerpo_completo", "Sandbag"),
        ("Sled push", "", "piernas", "Trineo"),
        ("Sled pull", "", "piernas", "Trineo"),
        ("Battle ropes", "", "brazos", "Cuerdas de batalla"),
        ("Broad jump", "", "piernas", "Ninguno"),
        ("Tuck jump", "", "piernas", "Ninguno"),
    ],
    "isometrico": [
        ("Wall sit", "", "piernas", "Pared"),
        ("Hanging bar hold", "Dead hang", "brazos", "Barra fija"),
        ("Deadlift hold", "", "espalda", "Barra"),
        ("Handstand hold", "", "hombros", "Pared"),
    ],
    "movilidad": [
        ("Movilidad articular", "Rutina guiada", "cuerpo_completo", "Ninguno"),
        ("World's greatest stretch", "", "cuerpo_completo", "Ninguno"),
        ("Respiración diafragmática", "", "cuerpo_completo", "Ninguno"),
        ("Arm circles", "", "hombros", "Ninguno"),
        ("PVC pass-through", "", "hombros", "PVC"),
        ("Hip circles", "", "cadera_gluteos", "Ninguno"),
        ("Deep squat hold", "", "cadera_gluteos", "Ninguno"),
        ("Couch stretch", "", "cadera_gluteos", "Pared"),
        ("Pigeon stretch", "", "cadera_gluteos", "Ninguno"),
        ("Cat-cow", "", "espalda", "Ninguno"),
        ("Thoracic rotation", "", "espalda", "Ninguno"),
        ("Child's pose", "", "espalda", "Ninguno"),
        ("Hamstring stretch", "", "piernas", "Ninguno"),
        ("Cobra stretch", "", "abdomen", "Ninguno"),
    ],
}

# slug, nombre, tipo, para qué
ACCESSORIES = [
    ("calleras", "Calleras (grips)", "personal", "Proteger las manos en la barra"),
    ("magnesio", "Magnesio (tiza)", "personal", "Mejorar el agarre"),
    ("tape", "Cinta (tape)", "personal", "Proteger pulgares en hook grip y manos"),
    ("munequeras", "Muñequeras (wrist wraps)", "personal", "Estabilizar muñecas"),
    ("rodilleras", "Rodilleras (knee sleeves)", "personal", "Calor y soporte de rodilla"),
    ("cinturon", "Cinturón de levantamiento", "personal", "Soporte lumbar en cargas altas"),
    ("straps", "Straps", "personal", "Sostener el agarre en tirones pesados"),
    ("zapatos-halterofilia", "Zapatos de halterofilia", "personal", "Estabilidad en levantamientos"),
    ("zapatillas-correr", "Zapatillas de correr", "personal", "Carrera"),
    ("cuerda-saltar", "Cuerda de saltar propia", "personal", "Saltos a la medida del atleta"),
    ("medias-altas", "Medias altas o protector de espinillas", "personal", "Evitar raspones"),
    ("banda-elastica", "Banda elástica", "personal", "Asistencia o escala"),
    ("abmat", "AbMat", "personal", "Apoyo lumbar"),
    ("coderas", "Coderas o protector de codos", "personal", "Proteger codos"),
    ("toalla-agua", "Toalla y botella de agua", "personal", "Siempre"),
    ("barra-discos", "Barra olímpica, discos y seguros", "box", "Halterofilia y fuerza"),
    ("mancuernas", "Mancuernas", "box", "Ejercicios DB"),
    ("kettlebell", "Kettlebell", "box", "Ejercicios KB"),
    ("balon", "Balón medicinal o slam ball", "box", "Wall ball, ball clean, ball slam"),
    ("cajon", "Cajón", "box", "Box jumps, step ups"),
    ("anillas", "Anillas", "box", "Ring rows, dips, muscle ups"),
    ("maquina-cardio", "Remo, bike o ski erg", "box", "Row, bike, ski erg"),
    ("ghd", "GHD", "box", "GHD sit up, back extension"),
    ("cuerda-escalar", "Cuerda de escalar", "box", "Rope climb"),
    ("pared", "Pared libre o espacio marcado", "box", "Wall walk, handstand, wall sit"),
]

# Reglas ejercicio → accesorios. Cada regla: (función que decide, [slugs]).
PULL_BAR = {"Strict pull up", "Kipping pull up", "Butterfly pull up", "Chin up", "Chest to bar",
            "Weighted pull up", "Bar muscle up", "Toes to bar", "Knees to elbows",
            "Hanging knee raise", "Hanging bar hold"}
HOOK_GRIP = {"Snatch", "Power snatch", "Hang power snatch", "Squat snatch", "Clean", "Power clean",
             "Hang power clean", "Hang clean", "Squat clean", "Clean and jerk", "Cluster"}
WRISTS = {"Push jerk", "Split jerk", "Push press", "Shoulder press", "Overhead squat", "Front squat",
          "Strict handstand push up", "Kipping handstand push up", "Snatch balance", "Thruster",
          "Clean and jerk", "Handstand hold", "Handstand walk"}
KNEES = {"Back squat", "Front squat", "Overhead squat", "Wall ball", "Thruster", "Pistol",
         "Squat clean", "Squat snatch", "Goblet squat", "Cluster"}
BELT = {"Deadlift", "Back squat", "Sumo deadlift", "Clean deadlift", "Snatch deadlift"}
STRAPS = {"Snatch deadlift", "Snatch high pull", "Clean pull", "Deadlift hold", "Deadlift"}
LIFT_SHOES = {"Snatch", "Squat snatch", "Clean", "Squat clean", "Overhead squat", "Clean and jerk",
              "Back squat", "Front squat", "Snatch balance"}
SHINS = {"Rope climb", "Legless rope climb", "Deadlift", "Box jump", "Box jump over",
         "Snatch deadlift", "Clean deadlift", "Sumo deadlift"}
BAND = {"Strict pull up", "Kipping pull up", "Chin up", "Ring dip", "Bar dip", "Bar muscle up", "Ring muscle up"}
ELBOWS = {"Burpee", "Fast burpee", "Burpee over bar", "Bear crawl"}


def accessories_for(name: str, implement: str) -> list[str]:
    out: set[str] = set()
    imp = implement.lower()
    if name in PULL_BAR:
        out |= {"calleras", "magnesio"}
    if name in {"Rope climb", "Legless rope climb"}:
        out |= {"magnesio", "tape", "cuerda-escalar"}
    if name in HOOK_GRIP:
        out.add("tape")
    if name in WRISTS:
        out.add("munequeras")
    if name in KNEES:
        out.add("rodilleras")
    if name in BELT:
        out.add("cinturon")
    if name in STRAPS:
        out.add("straps")
    if name in LIFT_SHOES:
        out.add("zapatos-halterofilia")
    if name in SHINS:
        out.add("medias-altas")
    if name in BAND:
        out.add("banda-elastica")
    if name in ELBOWS:
        out.add("coderas")
    if name in {"Run", "Shuttle run"}:
        out.add("zapatillas-correr")
    if name in {"Double unders", "Single unders"}:
        out.add("cuerda-saltar")
    if name == "Sit up":
        out.add("abmat")
    if imp.startswith("barra") and "fija" not in imp:
        out |= {"barra-discos", "magnesio"}
    if "mancuerna" in imp:
        out.add("mancuernas")
    if "kettlebell" in imp:
        out |= {"kettlebell", "magnesio"}
    if "balón" in imp or "slam ball" in imp:
        out.add("balon")
    if "cajón" in imp:
        out.add("cajon")
    if "anillas" in imp:
        out.add("anillas")
    if imp in {"remo", "assault o echo bike", "ski erg"}:
        out.add("maquina-cardio")
    if imp == "ghd":
        out.add("ghd")
    if imp == "pared":
        out.add("pared")
    return sorted(out)


def slugify(txt: str) -> str:
    txt = unicodedata.normalize("NFKD", txt).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", txt.lower()).strip("-")


def q(s: str) -> str:
    return "'" + s.replace("'", "''") + "'"


NOT_LOADED_BARBELL = {"Burpee over bar"}


def main() -> None:
    lines = ["-- Generado por tools/gen_seed.py — no editar a mano.", "begin;", ""]
    lines.append("insert into public.accessories (slug, name, kind, purpose) values")
    lines.append(",\n".join(f"  ({q(s)}, {q(n)}, {q(k)}, {q(p)})" for s, n, k, p in ACCESSORIES))
    lines.append("on conflict (slug) do update set name = excluded.name, kind = excluded.kind, purpose = excluded.purpose;")
    lines.append("")

    rows, links, count = [], [], 0
    for ex_type, items in LIBRARY.items():
        for name, alias, zone, implement in items:
            count += 1
            slug = slugify(name)
            imp = implement.lower()
            uses_barbell = imp.startswith("barra") and "fija" not in imp and name not in NOT_LOADED_BARBELL
            aliases = "array[" + q(alias) + "]::text[]" if alias else "'{}'::text[]"
            rows.append(f"  ({q(slug)}, {q(name)}, {aliases}, {q(ex_type)}, {q(zone)}, {q(implement)}, {str(uses_barbell).lower()})")
            for acc in accessories_for(name, implement):
                links.append(f"  ({q(slug)}, {q(acc)})")

    lines.append("insert into public.exercises (slug, name, aliases, type, body_zone, implement, uses_barbell) values")
    lines.append(",\n".join(rows))
    lines.append("on conflict (slug) do update set name = excluded.name, aliases = excluded.aliases, type = excluded.type,")
    lines.append("  body_zone = excluded.body_zone, implement = excluded.implement, uses_barbell = excluded.uses_barbell;")
    lines.append("")
    lines.append("insert into public.exercise_accessories (exercise_id, accessory_slug)")
    lines.append("select e.id, v.acc from (values")
    lines.append(",\n".join(links))
    lines.append(") as v(slug, acc) join public.exercises e on e.slug = v.slug")
    lines.append("on conflict do nothing;")
    lines.append("")
    lines.append("commit;")

    out = Path(__file__).resolve().parent.parent / "supabase" / "seed.sql"
    out.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"{count} ejercicios, {len(ACCESSORIES)} accesorios, {len(links)} vínculos → {out}")


if __name__ == "__main__":
    main()
