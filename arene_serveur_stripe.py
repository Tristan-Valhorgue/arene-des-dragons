"""
Arène des Dragons — Routes FastAPI pour la Boutique Stripe (Checkout + Claim + Webhook).

Installation dans arene-serveur/app.py (2 lignes à la fin du fichier, comme le dashboard) :
    from arene_serveur_stripe import brancher_stripe
    brancher_stripe(app)   # ou brancher_stripe(app, db_path="arene.db")

Variables d'environnement à définir sur OVH (systemd / .env) :
    STRIPE_SECRET_KEY="sk_live_..."      (ou sk_test_... pour tester sans payer)
    STRIPE_WEBHOOK_SECRET="whsec_..."    (optionnel mais recommandé pour le webhook)

Dépendance Python sur OVH :
    pip install stripe
"""

import os
import sqlite3
import time
from typing import Any, Dict, Optional

from fastapi import FastAPI, HTTPException, Request
from pydantic import BaseModel

try:
    import stripe  # type: ignore
except ImportError:
    stripe = None

# Catalogue canonique côté serveur — source UNIQUE de vérité pour les prix (en centimes d'euro)
STRIPE_OFFERS: Dict[str, Dict[str, Any]] = {
    # Packs Spéciaux
    "pack_bienvenue":   {"name": "Pack Bienvenue (200 gemmes, 3 500 or, 2 coffres d’or, bonus épique)", "cents": 199},
    "pack_aventurier":  {"name": "Pack Aventurier (550 gemmes, 8 000 or, 3 coffres d’or, 120 énergie en Campagne et en Aventure, bonus épique)",    "cents": 499},
    "pack_conquerant":  {"name": "Pack Conquérant (1 700 gemmes, 25 000 or, 3 coffres légendaires, 15 reliques par zone, bonus épique)",     "cents": 1499},
    "pack_magique_x3":  {"name": "Trio magique (700 gemmes, 14 000 or, 3 coffres magiques, bonus épique)",    "cents": 1999},
    # Gemmes
    "gems_100":         {"name": "100 Gemmes — Arène des Dragons",   "cents": 99},
    "gems_320":         {"name": "320 Gemmes — Arène des Dragons",   "cents": 299},
    "gems_680":         {"name": "680 Gemmes — Arène des Dragons",   "cents": 599},
    "gems_1500":        {"name": "1 500 Gemmes — Arène des Dragons", "cents": 1199},
    "gems_3400":        {"name": "3 400 Gemmes — Arène des Dragons", "cents": 2499},
    "gems_7500":        {"name": "7 500 Gemmes — Arène des Dragons", "cents": 4999},
    # Dragons Légendaires Directs
    "dragon_kaldera":   {"name": "Pack Dragon Kaldera (Feu · Légendaire + 300 gemmes + 5 000 or)",         "cents": 999},
    "dragon_leviathan": {"name": "Pack Dragon Léviathan (Eau · Légendaire + 300 gemmes + 5 000 or)",       "cents": 999},
    "dragon_gaia":      {"name": "Pack Dragon Gaïa (Nature · Légendaire + 300 gemmes + 5 000 or)",         "cents": 999},
    "dragon_solarion":  {"name": "Pack Dragon Solarion (Lumière · Légendaire + 400 gemmes + 8 000 or)",    "cents": 1299},
    "dragon_nocturne":  {"name": "Pack Dragon Nocturne (Ombre · Légendaire + 400 gemmes + 8 000 or)",      "cents": 1299},
}

ALLOWED_RETURN_PREFIXES = (
    "https://tristan-valhorgue.github.io/arene-des-dragons",
    "https://arene.tcnrenov.fr",
    "http://localhost",
    "http://127.0.0.1",
)


class CheckoutReq(BaseModel):
    offer_id: str
    player_name: str = "Invité"
    return_url: str = "https://tristan-valhorgue.github.io/arene-des-dragons/"


class ClaimReq(BaseModel):
    session_id: str


def _db_path(explicit: Optional[str]) -> str:
    for cand in (explicit, os.environ.get("ARENE_BASE"), "/donnees/arene.db", "arene.db"):
        if cand and os.path.isdir(os.path.dirname(cand) or "."):
            return cand
    return "stripe_orders.db"


def _init_table(path: str) -> None:
    con = sqlite3.connect(path)
    try:
        con.execute(
            """
            CREATE TABLE IF NOT EXISTS stripe_orders (
                session_id TEXT PRIMARY KEY,
                offer_id TEXT NOT NULL,
                player_name TEXT,
                amount_cents INTEGER,
                status TEXT NOT NULL,
                claimed INTEGER NOT NULL DEFAULT 0,
                created_at REAL NOT NULL,
                claimed_at REAL
            )
            """
        )
        con.commit()
    finally:
        con.close()


def brancher_stripe(app: FastAPI, db_path: Optional[str] = None) -> None:
    path = _db_path(db_path)
    _init_table(path)

    def _get_stripe():
        key = (os.environ.get("STRIPE_SECRET_KEY") or "").strip()
        if not stripe or not key:
            raise HTTPException(status_code=503, detail="STRIPE_NOT_CONFIGURED")
        stripe.api_key = key
        return stripe

    @app.get("/api/stripe/status")
    def stripe_status():
        key = (os.environ.get("STRIPE_SECRET_KEY") or "").strip()
        return {
            "ready": bool(stripe and key),
            "mode": "test" if key.startswith("sk_test_") else ("live" if key.startswith("sk_live_") else "off"),
            "offers": len(STRIPE_OFFERS),
        }

    @app.post("/api/stripe/checkout")
    def stripe_checkout(req: CheckoutReq):
        st = _get_stripe()
        offer = STRIPE_OFFERS.get(req.offer_id)
        if not offer:
            raise HTTPException(status_code=400, detail="Offre inconnue.")

        ret = (req.return_url or "").split("?")[0].split("#")[0]
        if not any(ret.startswith(p) for p in ALLOWED_RETURN_PREFIXES):
            ret = "https://tristan-valhorgue.github.io/arene-des-dragons/"

        player = (req.player_name or "Invité").strip()[:40]
        try:
            session = st.checkout.Session.create(
                mode="payment",
                payment_method_types=["card"],
                line_items=[{
                    "price_data": {
                        "currency": "eur",
                        "unit_amount": offer["cents"],
                        "product_data": {"name": offer["name"]},
                    },
                    "quantity": 1,
                }],
                metadata={"offer_id": req.offer_id, "player_name": player},
                success_url=f"{ret}?stripe_ok=1&session_id={{CHECKOUT_SESSION_ID}}",
                cancel_url=f"{ret}?stripe_cancel=1",
            )
        except Exception as e:
            raise HTTPException(status_code=502, detail=f"Erreur Stripe : {e}")

        con = sqlite3.connect(path)
        try:
            con.execute(
                """INSERT OR IGNORE INTO stripe_orders
                   (session_id, offer_id, player_name, amount_cents, status, claimed, created_at)
                   VALUES (?, ?, ?, ?, 'pending', 0, ?)""",
                (session.id, req.offer_id, player, offer["cents"], time.time()),
            )
            con.commit()
        finally:
            con.close()

        return {"url": session.url, "session_id": session.id}

    @app.post("/api/stripe/claim")
    def stripe_claim(req: ClaimReq):
        st = _get_stripe()
        sid = (req.session_id or "").strip()
        if not sid.startswith("cs_"):
            raise HTTPException(status_code=400, detail="Session Stripe invalide.")

        try:
            session = st.checkout.Session.retrieve(sid)
        except Exception as e:
            raise HTTPException(status_code=400, detail=f"Impossible de vérifier la session : {e}")

        if getattr(session, "payment_status", None) != "paid":
            raise HTTPException(status_code=402, detail="Paiement non finalisé.")

        meta = getattr(session, "metadata", {}) or {}
        offer_id = meta.get("offer_id")
        player = meta.get("player_name") or "Invité"
        if not offer_id or offer_id not in STRIPE_OFFERS:
            raise HTTPException(status_code=400, detail="Offre introuvable dans la session.")

        # Idempotence atomique SQLite : impossible de créditer deux fois la même session
        con = sqlite3.connect(path)
        try:
            con.execute("BEGIN IMMEDIATE")
            row = con.execute("SELECT claimed FROM stripe_orders WHERE session_id = ?", (sid,)).fetchone()
            if row and row[0] == 1:
                con.rollback()
                raise HTTPException(status_code=409, detail="Ce paiement a déjà été crédité sur ton compte.")
            if row:
                con.execute(
                    "UPDATE stripe_orders SET status='paid', claimed=1, claimed_at=? WHERE session_id=?",
                    (time.time(), sid),
                )
            else:
                con.execute(
                    """INSERT INTO stripe_orders
                       (session_id, offer_id, player_name, amount_cents, status, claimed, created_at, claimed_at)
                       VALUES (?, ?, ?, ?, 'paid', 1, ?, ?)""",
                    (sid, offer_id, player, STRIPE_OFFERS[offer_id]["cents"], time.time(), time.time()),
                )
            con.commit()
        finally:
            con.close()

        return {"ok": True, "offer_id": offer_id, "player_name": player}

    @app.post("/api/stripe/webhook")
    async def stripe_webhook(request: Request):
        st = _get_stripe()
        payload = await request.body()
        sig = request.headers.get("stripe-signature", "")
        wh_secret = (os.environ.get("STRIPE_WEBHOOK_SECRET") or "").strip()

        if wh_secret:
            try:
                event = st.Webhook.construct_event(payload, sig, wh_secret)
            except Exception:
                raise HTTPException(status_code=400, detail="Signature webhook invalide.")
        else:
            event = await request.json()

        if event.get("type") == "checkout.session.completed":
            sess = (event.get("data") or {}).get("object") or {}
            sid = sess.get("id")
            meta = sess.get("metadata") or {}
            oid = meta.get("offer_id")
            if sid and oid in STRIPE_OFFERS:
                con = sqlite3.connect(path)
                try:
                    con.execute(
                        """INSERT INTO stripe_orders
                           (session_id, offer_id, player_name, amount_cents, status, claimed, created_at)
                           VALUES (?, ?, ?, ?, 'paid', 0, ?)
                           ON CONFLICT(session_id) DO UPDATE SET status='paid'""",
                        (sid, oid, meta.get("player_name") or "Invité", STRIPE_OFFERS[oid]["cents"], time.time()),
                    )
                    con.commit()
                finally:
                    con.close()
        return {"received": True}
