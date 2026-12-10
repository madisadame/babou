"""Répartit les bonnes réponses des QCM sans schéma prévisible.

    /usr/bin/python3 backend/production/repartir-reponses.py <manifeste.json>

Casse les cycles de bonnes réponses détectés par valider.mjs.

CLAUDE.md : « Répartir les bonnes réponses entre a, b et c sans schéma
prévisible. » En écrivant les QCM à la main on produit sans le vouloir des
cycles (a,b,c,a,b,c…). Ce script repose les bonnes réponses sur une suite
déterministe tirée de l'identifiant de la question — donc reproductible — en
s'interdisant trois fois la même lettre d'affilée et tout cycle de période 3.
Il fait TOURNER les trois propositions et réécrit les préfixes « A. B. C. » :
le texte des propositions ne change pas, seule leur place change.
"""
import hashlib, json, pathlib, re, sys

CLES = ["a", "b", "c"]

def suite(chapitre_id, n):
    out = []
    for i in range(n):
        h = int(hashlib.sha256(f"{chapitre_id}:{i}".encode()).hexdigest(), 16)
        choix = [k for k in CLES
                 if not (len(out) >= 2 and out[-1] == out[-2] == k)
                 and not (len(out) >= 3 and k == out[-3] and out[-1] != out[-2])]
        if not choix:
            choix = [k for k in CLES if not (len(out) >= 2 and out[-1] == out[-2] == k)] or CLES
        out.append(choix[h % len(choix)])
    return out

def appliquer(fichier):
    f = pathlib.Path(fichier)
    m = json.loads(f.read_text(encoding="utf-8"))
    bouges = 0
    for c in m["chapitres"]:
        qs = c.get("questions", [])
        cible = suite(c["id"], len(qs))
        for q, veut in zip(qs, cible):
            a = q["bonne_reponse"]
            if a == veut:
                continue
            textes = {x["cle"]: re.sub(r"^[ABC]\.\s*", "", x["texte_fr"]) for x in q["choix"]}
            ordre = CLES[:]
            # on échange la place de la bonne réponse avec celle visée
            ordre[CLES.index(a)], ordre[CLES.index(veut)] = veut, a
            nouveau = {}
            for ancienne, nouvelle in zip(CLES, ordre):
                nouveau[nouvelle] = textes[ancienne]
            q["choix"] = [{"cle": k, "texte_fr": f"{k.upper()}. {nouveau[k]}"} for k in CLES]
            q["bonne_reponse"] = veut
            bouges += 1
    f.write_text(json.dumps(m, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    suites = {c["id"].rsplit("-", 1)[1]: "".join(q["bonne_reponse"] for q in c.get("questions", []))
              for c in m["chapitres"]}
    print(f"{bouges} question(s) repositionnée(s)")
    for k, v in suites.items():
        print(f"  {k} : {v}")

appliquer(sys.argv[1])

# Second passage : garantir que les trois lettres sont employées dans chaque
# chapitre d'au moins trois questions. valider.mjs signale « aucune bonne
# réponse en c », et il a raison : un lecteur qui remarque qu'une lettre ne sort
# jamais a gagné une information gratuite.
def equilibrer(fichier):
    f = pathlib.Path(fichier)
    m = json.loads(f.read_text(encoding="utf-8"))
    corrige = 0
    for c in m["chapitres"]:
        qs = c.get("questions", [])
        if len(qs) < 3:
            continue
        for manquante in [k for k in CLES if all(q["bonne_reponse"] != k for q in qs)]:
            # on déplace la bonne réponse de la question dont la lettre est la
            # plus représentée, en partant de la fin
            trop = max(CLES, key=lambda k: sum(q["bonne_reponse"] == k for q in qs))
            q = next(x for x in reversed(qs) if x["bonne_reponse"] == trop)
            textes = {x["cle"]: re.sub(r"^[ABC]\.\s*", "", x["texte_fr"]) for x in q["choix"]}
            ordre = CLES[:]
            i, j = CLES.index(trop), CLES.index(manquante)
            ordre[i], ordre[j] = manquante, trop
            nouveau = {n: textes[a] for a, n in zip(CLES, ordre)}
            q["choix"] = [{"cle": k, "texte_fr": f"{k.upper()}. {nouveau[k]}"} for k in CLES]
            q["bonne_reponse"] = manquante
            corrige += 1
    f.write_text(json.dumps(m, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{corrige} chapitre(s) rééquilibré(s)")
    for c in m["chapitres"]:
        print(f"  {c['id'].rsplit('-',1)[1]} : {''.join(q['bonne_reponse'] for q in c.get('questions',[]))}")

equilibrer(sys.argv[1])
