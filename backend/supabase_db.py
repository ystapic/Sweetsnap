"""
Supabase Database Module for Sweet Snap.
Handles all database operations using Supabase (Postgres).
Uses service_role key for server-side operations.
"""

import os
import logging
from datetime import datetime
from typing import Optional
from supabase import create_client, Client

logger = logging.getLogger(__name__)

_supabase_client: Optional[Client] = None


def get_supabase() -> Client:
    """Get or create Supabase client (singleton)."""
    global _supabase_client
    if _supabase_client is None:
        url = os.environ.get("SUPABASE_URL", "")
        key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
        if not url or not key:
            raise RuntimeError("SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be set")
        _supabase_client = create_client(url, key)
    return _supabase_client


# ========================
# AUTH
# ========================

async def signup_user(email: str, password: str) -> dict:
    """Create a new user via Supabase Auth (admin API, auto-confirms email)."""
    sb = get_supabase()
    try:
        # Use admin API to create user with confirmed email
        result = sb.auth.admin.create_user({
            "email": email,
            "password": password,
            "email_confirm": True  # Auto-confirm for app signup
        })
        if result.user:
            return {"user_id": str(result.user.id), "email": result.user.email, "success": True}
        return {"success": False, "error": "Signup failed"}
    except Exception as e:
        logger.error(f"Signup error: {e}")
        return {"success": False, "error": str(e)}


async def login_user(email: str, password: str) -> dict:
    """Login user via Supabase Auth."""
    sb = get_supabase()
    try:
        result = sb.auth.sign_in_with_password({"email": email, "password": password})
        if result.user:
            return {
                "user_id": str(result.user.id),
                "email": result.user.email,
                "access_token": result.session.access_token if result.session else None,
                "refresh_token": result.session.refresh_token if result.session else None,
                "success": True
            }
        return {"success": False, "error": "Login failed"}
    except Exception as e:
        logger.error(f"Login error: {e}")
        return {"success": False, "error": str(e)}


# ========================
# PROFILES
# ========================

async def get_profile(user_id: str) -> Optional[dict]:
    """Get user profile by user_id."""
    sb = get_supabase()
    try:
        result = sb.table("profiles").select("*").eq("user_id", user_id).maybe_single().execute()
        return result.data
    except Exception as e:
        logger.error(f"Get profile error: {e}")
        return None


async def upsert_profile(user_id: str, data: dict) -> dict:
    """Create or update user profile."""
    sb = get_supabase()
    try:
        data["user_id"] = user_id
        data["updated_at"] = datetime.utcnow().isoformat()
        result = sb.table("profiles").upsert(data, on_conflict="user_id").execute()
        return result.data[0] if result.data else {}
    except Exception as e:
        logger.error(f"Upsert profile error: {e}")
        return {}


# ========================
# MEALS
# ========================

async def save_meal(user_id: str, meal_data: dict) -> dict:
    """Save a confirmed meal."""
    sb = get_supabase()
    try:
        meal_data["user_id"] = user_id
        result = sb.table("meals").insert(meal_data).execute()
        return result.data[0] if result.data else {}
    except Exception as e:
        logger.error(f"Save meal error: {e}")
        return {}


async def get_meals(user_id: str, limit: int = 20) -> list:
    """Get user's meal history."""
    sb = get_supabase()
    try:
        result = sb.table("meals").select("*").eq("user_id", user_id).order("created_at", desc=True).limit(limit).execute()
        return result.data or []
    except Exception as e:
        logger.error(f"Get meals error: {e}")
        return []


# ========================
# MEAL ANALYSES
# ========================

async def save_meal_analysis(user_id: str, analysis_data: dict) -> dict:
    """Save an AI + USDA meal analysis."""
    sb = get_supabase()
    try:
        analysis_data["user_id"] = user_id
        result = sb.table("meal_analyses").insert(analysis_data).execute()
        return result.data[0] if result.data else {}
    except Exception as e:
        logger.error(f"Save analysis error: {e}")
        return {}


# ========================
# MEAL FEEDBACK
# ========================

async def save_feedback(user_id: str, feedback_data: dict) -> dict:
    """Save meal feedback from user."""
    sb = get_supabase()
    try:
        feedback_data["user_id"] = user_id
        result = sb.table("meal_feedback").insert(feedback_data).execute()
        return result.data[0] if result.data else {}
    except Exception as e:
        logger.error(f"Save feedback error: {e}")
        return {}


# ========================
# USDA CACHE
# ========================

async def get_cached_usda(food_name: str) -> Optional[dict]:
    """Get cached USDA lookup result."""
    sb = get_supabase()
    try:
        result = sb.table("usda_cache").select("*").eq("food_name", food_name.lower()).maybe_single().execute()
        return result.data
    except Exception as e:
        return None


async def cache_usda(food_name: str, usda_data: dict):
    """Cache a USDA lookup result."""
    sb = get_supabase()
    try:
        sb.table("usda_cache").upsert({
            "food_name": food_name.lower(),
            "usda_fdc_id": usda_data.get("usda_fdc_id"),
            "usda_description": usda_data.get("usda_description"),
            "usda_data_type": usda_data.get("usda_data_type"),
            "carbs_per_100g": usda_data.get("carbs_per_100g"),
            "protein_per_100g": usda_data.get("protein_total", 0) / max(usda_data.get("serving_size_grams", 100), 1) * 100,
            "fat_per_100g": usda_data.get("fat_total", 0) / max(usda_data.get("serving_size_grams", 100), 1) * 100,
            "calories_per_100g": usda_data.get("calories_total", 0) / max(usda_data.get("serving_size_grams", 100), 1) * 100,
            "fiber_per_100g": usda_data.get("fiber_total", 0) / max(usda_data.get("serving_size_grams", 100), 1) * 100,
        }, on_conflict="food_name").execute()
    except Exception as e:
        logger.error(f"Cache USDA error: {e}")
