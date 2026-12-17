"""
Arène des Dragons — Routes FastAPI pour dashboard.html (joueurs en ligne + niveaux).

Installation dans arene-serveur/app.py (2 lignes à la fin du fichier) :
    from arene_serveur_dashboard import brancher_dashboard
    brancher_dashboard(app)   # ou brancher_dashboard(app, db_path="arene.db")

Optionnel (sécurité) :
    export DASHBOARD_KEY="ton-mot-de-passe-secret"
    Si DASHBOARD_KEY est définie, dashboard.html demandera cette clé (?cle=...).
"""

import json
import os
import sqlite3
import time
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException, Query, Request

PRESENCE_TTL = 120          # secondes avant qu'un joueur soit considéré hors ligne
ACTIFS_24H_TTL = 86400      # 24 heures
_PRESENCE: Dict[str, Dict[str, Any]] = {}
_SEEN_24H: Dict[str, float] = {}


def _niveau_depuis_xp(xp: int) -> int:
    """Même formule exacte que compte.js : besoin(n) = 40 + 10*n, max 100."""
    n = 1
    x = max(0, int(xp or 0))
    while n < 100 and x >= 40 + 10 * n:
        x -= 40 + 10 * n
        n += 1
    return n


def _nettoyer(now: float) -> None:
    for sid in [k for k, v in _PRESENCE.items() if now - v.get("vu", 0) > PRESENCE_TTL]:
        _PRESENCE.pop(sid, None)
    for key in [k for k, t in _SEEN_24H.items() if now - t > ACTIFS_24H_TTL]:
        _SEEN_24H.pop(key, None)


def _trouver_sqlite(db_path: Optional[str]) -> Optional[str]:
    for cand in (db_path, os.environ.get("ARENE_BASE"), "/donnees/arene.db", "arene.db", "comptes.db", "data/arene.db"):
        if cand and os.path.isfile(cand):
            return cand
    return None


def _lire_comptes_sqlite(db_path: Optional[str], online_names: set) -> List[Dict[str, Any]]:
    """Lit automatiquement les comptes enregistrés dans SQLite si la base est présente."""
    path = _trouver_sqlite(db_path)
    if not path:
        return []
    out: List[Dict[str, Any]] = []
    try:
        con = sqlite3.connect(path)
        con.row_factory = sqlite3.Row
        cur = con.cursor()
        tables = [r[0] for r in cur.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall()]
        table = next((t for t in ("comptes", "accounts", "joueurs") if t in tables), None)
        if not table:
            con.close()
            return []
        cols = {r[1] for r in cur.execute(f"PRAGMA table_info({table})").fetchall()}
        col_nom = next((c for c in ("nom", "pseudo", "name") if c in cols), None)
        col_partie = next((c for c in ("partie", "partie_json", "sauvegarde", "save", "data", "json") if c in cols), None)
        col_vu = next((c for c in ("vu", "maj", "updated_at", "modifie", "derniere_visite") if c in cols), None)
        if not col_nom:
            con.close()
            return []

        sel = [col_nom]
        if col_partie:
            sel.append(col_partie)
        if col_vu:
            sel.append(col_vu)

        for row in cur.execute(f"SELECT {', '.join(sel)} FROM {table}").fetchall():
            nom = str(row[col_nom] or "").strip()
            if not nom:
                continue
            cx = 0
            cn = 1
            dragons = None
            donjon = 0
            etape = 0
            if col_partie and row[col_partie]:
                try:
                    raw_p = row[col_partie]
                    if isinstance(raw_p, (bytes, bytearray)):
                        raw_p = raw_p.decode("utf-8", errors="ignore")
                    p = json.loads(raw_p) if isinstance(raw_p, str) else raw_p
                    if isinstance(p, dict):
                        cx = int(p.get("cx") or p.get("xp") or 0)
                        cn = int(p.get("cn") or 1)
                        owned = p.get("owned")
                        if isinstance(owned, dict):
                            dragons = len(owned)
                        donjon = int(p.get("dj") or 0)
                        etape = int(p.get("stage") or 0)
                except Exception:
                    pass
            vu_raw = row[col_vu] if col_vu else 0
            vu = int(vu_raw / 1000) if isinstance(vu_raw, (int, float)) and vu_raw > 1e12 else int(vu_raw or 0)
            is_on = nom.lower() in online_names
            out.append({
                "nom": nom,
                "compte": True,
                "niveau": max(cn, _niveau_depuis_xp(cx)),
                "dragons": dragons,
                "donjon": donjon,
                "etape": etape,
                "puissance": None,
                "ecran": "En jeu" if is_on else "—",
                "vu": vu,
                "online": is_on,
            })
        con.close()
    except Exception:
        return []
    return out


def brancher_dashboard(app: FastAPI, db_path: Optional[str] = None) -> None:
    """Ajoute POST /api/presence et GET /api/dashboard sur l'application FastAPI existante."""

    @app.post("/api/presence")
    async def api_presence(req: Request):
        now = time.time()
        try:
            body = await req.json()
        except Exception:
            raise HTTPException(status_code=400, detail="JSON invalide")

        sid = str(body.get("sid") or "")[:32].strip()
        if not sid:
            raise HTTPException(status_code=400, detail="sid manquant")

        if body.get("offline"):
            _PRESENCE.pop(sid, None)
            return {"ok": True}

        nom = str(body.get("nom") or "Invité")[:24].strip() or "Invité"
        compte = bool(body.get("compte"))
        niveau = max(1, min(100, int(body.get("niveau") or 1)))
        entry = {
            "sid": sid,
            "nom": nom,
            "compte": compte,
            "niveau": niveau,
            "dragons": max(0, int(body.get("dragons") or 0)),
            "etape": max(0, int(body.get("etape") or 0)),
            "donjon": max(0, int(body.get("donjon") or 0)),
            "puissance": max(0, int(body.get("puissance") or 0)),
            "ecran": str(body.get("ecran") or "QG")[:32],
            "vu": int(now),
        }
        _PRESENCE[sid] = entry
        _SEEN_24H[(nom.lower() if compte else sid)] = now
        _nettoyer(now)
        return {"ok": True, "nb_en_ligne": len(_PRESENCE)}

    @app.get("/api/dashboard")
    async def api_dashboard(cle: Optional[str] = Query(default=None)):
        secret = os.environ.get("DASHBOARD_KEY", "").strip()
        if not secret:
            raise HTTPException(status_code=403, detail="DASHBOARD_KEY non configurée sur le serveur")
        if cle != secret:
            raise HTTPException(status_code=403, detail="Clé admin invalide")

        now = time.time()
        _nettoyer(now)

        # Dédupliquer par nom de compte (si un joueur a 2 onglets ouverts)
        by_key: Dict[str, Dict[str, Any]] = {}
        for sid, p in _PRESENCE.items():
            k = ("c:" + p["nom"].lower()) if p["compte"] else ("g:" + sid)
            if k not in by_key or p["vu"] > by_key[k]["vu"]:
                by_key[k] = p

        en_ligne = sorted(by_key.values(), key=lambda x: (-x["niveau"], -x["vu"]))
        online_by_name = {p["nom"].lower(): p for p in en_ligne if p["compte"]}

        comptes = _lire_comptes_sqlite(db_path, set(online_by_name.keys()))
        # Enrichir les comptes en ligne avec leurs stats temps réel (écran, puissance)
        seen_names = set()
        for c in comptes:
            k = c["nom"].lower()
            seen_names.add(k)
            if k in online_by_name:
                live = online_by_name[k]
                c["niveau"] = max(c["niveau"], live["niveau"])
                c["ecran"] = live["ecran"]
                c["puissance"] = live["puissance"]
                c["vu"] = live["vu"]
                c["online"] = True
        for k, live in online_by_name.items():
            if k not in seen_names:
                comptes.append({**live, "online": True})

        actifs_24h = len(_SEEN_24H)
        if comptes:
            actifs_24h = max(actifs_24h, sum(1 for c in comptes if now - (c.get("vu") or 0) <= ACTIFS_24H_TTL))

        return {
            "ts": int(now),
            "nb_en_ligne": len(en_ligne),
            "actifs_24h": actifs_24h,
            "total_comptes": len(comptes),
            "en_ligne": en_ligne,
            "comptes": comptes,
        }
