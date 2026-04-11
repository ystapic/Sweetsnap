"""Supabase database client wrapper for SweetSnap API"""
import os
from supabase import create_client, Client
from typing import List, Dict, Any, Optional
from datetime import datetime

SUPABASE_URL = os.environ.get('SUPABASE_URL', '')
SUPABASE_KEY = os.environ.get('SUPABASE_ANON_KEY', '')
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)


class SupabaseDB:
    """Comprehensive Supabase database wrapper"""
    
    # ==================== PROFILES ====================
    @staticmethod
    async def get_profile(user_id: Optional[str] = None) -> Optional[Dict]:
        try:
            response = supabase.table('profiles').select('*').limit(1).execute()
            return response.data[0] if response.data else None
        except Exception as e:
            print(f"Error getting profile: {e}")
            return None
    
    @staticmethod
    async def insert_profile(profile_data: Dict) -> bool:
        try:
            existing = await SupabaseDB.get_profile()
            if existing:
                supabase.table('profiles').update(profile_data).eq('id', existing['id']).execute()
            else:
                supabase.table('profiles').insert(profile_data).execute()
            return True
        except Exception as e:
            print(f"Error saving profile: {e}")
            return False
    
    # ==================== MEALS ====================
    @staticmethod
    async def insert_meal(meal_data: Dict) -> bool:
        try:
            supabase.table('meals').insert(meal_data).execute()
            return True
        except Exception as e:
            print(f"Error inserting meal: {e}")
            return False
    
    @staticmethod
    async def delete_meal(meal_id: str) -> bool:
        try:
            supabase.table('meals').delete().eq('id', meal_id).execute()
            return True
        except Exception as e:
            print(f"Error deleting meal: {e}")
            return False
    
    @staticmethod
    async def get_meals(limit: int = 50, offset: int = 0) -> List[Dict]:
        try:
            response = (supabase.table('meals')
                       .select('*')
                       .order('confirmed_at', desc=True)
                       .range(offset, offset + limit)
                       .execute())
            return response.data if response.data else []
        except Exception as e:
            print(f"Error getting meals: {e}")
            return []
    
    @staticmethod
    async def get_meal_by_id(meal_id: str) -> Optional[Dict]:
        try:
            response = supabase.table('meals').select('*').eq('id', meal_id).execute()
            return response.data[0] if response.data else None
        except Exception as e:
            print(f"Error getting meal: {e}")
            return None
    
    @staticmethod
    async def count_meals() -> int:
        try:
            response = supabase.table('meals').select('id', count='exact').execute()
            return response.count or 0
        except Exception as e:
            print(f"Error counting meals: {e}")
            return 0
    
    @staticmethod
    async def get_today_meals(date_str: str) -> List[Dict]:
        try:
            response = (supabase.table('meals')
                       .select('*')
                       .gte('confirmed_at', date_str)
                       .execute())
            return response.data if response.data else []
        except Exception as e:
            print(f"Error getting today meals: {e}")
            return []
    
    @staticmethod
    async def get_all_meals_paginated(offset: int = 0, limit: int = 50) -> tuple[List[Dict], int]:
        try:
            response = (supabase.table('meals')
                       .select('*', count='exact')
                       .order('confirmed_at', desc=True)
                       .range(offset, offset + limit)
                       .execute())
            return response.data if response.data else [], response.count or 0
        except Exception as e:
            print(f"Error getting paginated meals: {e}")
            return [], 0
    
    @staticmethod
    async def get_all_meals() -> List[Dict]:
        try:
            response = (supabase.table('meals')
                       .select('*')
                       .order('confirmed_at', desc=True)
                       .limit(1000)
                       .execute())
            return response.data if response.data else []
        except Exception as e:
            print(f"Error getting all meals: {e}")
            return []
    
    @staticmethod
    async def update_meal(meal_id: str, update_data: Dict) -> bool:
        try:
            supabase.table('meals').update(update_data).eq('id', meal_id).execute()
            return True
        except Exception as e:
            print(f"Error updating meal: {e}")
            return False
    
    # ==================== MEAL ANALYSES ====================
    @staticmethod
    async def insert_meal_analysis(analysis_data: Dict) -> bool:
        try:
            supabase.table('meal_analyses').insert(analysis_data).execute()
            return True
        except Exception as e:
            print(f"Error inserting analysis: {e}")
            return False
    
    @staticmethod
    async def get_latest_analysis() -> Optional[Dict]:
        try:
            response = (supabase.table('meal_analyses')
                       .select('*')
                       .order('timestamp', desc=True)
                       .limit(1)
                       .execute())
            return response.data[0] if response.data else None
        except Exception as e:
            print(f"Error getting latest analysis: {e}")
            return None
    
    # ==================== CGM READINGS ====================
    @staticmethod
    async def insert_cgm_reading(reading_data: Dict) -> bool:
        try:
            supabase.table('cgm_readings').insert(reading_data).execute()
            return True
        except Exception as e:
            print(f"Error inserting CGM reading: {e}")
            return False
    
    @staticmethod
    async def get_latest_cgm() -> Optional[Dict]:
        try:
            response = (supabase.table('cgm_readings')
                       .select('*')
                       .order('timestamp', desc=True)
                       .limit(1)
                       .execute())
            return response.data[0] if response.data else None
        except Exception as e:
            print(f"Error getting latest CGM: {e}")
            return None
    
    @staticmethod
    async def count_cgm_readings() -> int:
        try:
            response = supabase.table('cgm_readings').select('id', count='exact').execute()
            return response.count or 0
        except Exception as e:
            print(f"Error counting CGM: {e}")
            return 0
    
    @staticmethod
    async def get_cgm_readings(days: int = 7) -> List[Dict]:
        try:
            response = (supabase.table('cgm_readings')
                       .select('*')
                       .order('timestamp', desc=True)
                       .limit(days * 288)  # ~1 reading every 5 min
                       .execute())
            return response.data if response.data else []
        except Exception as e:
            print(f"Error getting CGM readings: {e}")
            return []
    
    # ==================== CHAT ====================
    @staticmethod
    async def insert_chat_message(message_data: Dict) -> bool:
        try:
            supabase.table('chat_messages').insert(message_data).execute()
            return True
        except Exception as e:
            print(f"Error inserting message: {e}")
            return False
    
    @staticmethod
    async def get_chat_history(session_id: str, limit: int = 20) -> List[Dict]:
        try:
            response = (supabase.table('chat_messages')
                       .select('*')
                       .eq('session_id', session_id)
                       .order('timestamp', desc=False)
                       .limit(limit)
                       .execute())
            return response.data if response.data else []
        except Exception as e:
            print(f"Error getting chat history: {e}")
            return []
    
    @staticmethod
    async def count_chat_sessions() -> int:
        try:
            response = supabase.table('chat_messages').select('session_id', count='exact').execute()
            return response.count or 0
        except Exception as e:
            print(f"Error counting sessions: {e}")
            return 0
    
    # ==================== USERS ====================
    @staticmethod
    async def get_user(user_id: str) -> Optional[Dict]:
        try:
            response = supabase.table('users').select('*').eq('user_id', user_id).execute()
            return response.data[0] if response.data else None
        except Exception as e:
            print(f"Error getting user: {e}")
            return None
    
    @staticmethod
    async def insert_user(user_data: Dict) -> bool:
        try:
            supabase.table('users').insert(user_data).execute()
            return True
        except Exception as e:
            print(f"Error inserting user: {e}")
            return False
    
    @staticmethod
    async def update_user(user_id: str, update_data: Dict) -> bool:
        try:
            supabase.table('users').update(update_data).eq('user_id', user_id).execute()
            return True
        except Exception as e:
            print(f"Error updating user: {e}")
            return False
    
    @staticmethod
    async def count_users() -> int:
        try:
            response = supabase.table('users').select('id', count='exact').execute()
            return response.count or 0
        except Exception as e:
            print(f"Error counting users: {e}")
            return 0
    
    # ==================== USER SESSIONS ====================
    @staticmethod
    async def delete_session(token: str) -> bool:
        try:
            supabase.table('user_sessions').delete().eq('session_token', token).execute()
            return True
        except Exception as e:
            print(f"Error deleting session: {e}")
            return False
    
    # ==================== BODY STATS ====================
    @staticmethod
    async def get_body_stats(user_id: str = "default_user") -> Optional[Dict]:
        try:
            response = supabase.table('body_stats').select('*').eq('user_id', user_id).execute()
            return response.data[0] if response.data else None
        except Exception as e:
            print(f"Error getting body stats: {e}")
            return None
    
    @staticmethod
    async def update_body_stats(user_id: str, stats_data: Dict) -> bool:
        try:
            existing = await SupabaseDB.get_body_stats(user_id)
            if existing:
                supabase.table('body_stats').update(stats_data).eq('user_id', user_id).execute()
            else:
                stats_data['user_id'] = user_id
                supabase.table('body_stats').insert(stats_data).execute()
            return True
        except Exception as e:
            print(f"Error updating body stats: {e}")
            return False
    
    # ==================== MEAL FEEDBACK ====================
    @staticmethod
    async def insert_meal_feedback(feedback_data: Dict) -> bool:
        try:
            supabase.table('meal_feedback').insert(feedback_data).execute()
            return True
        except Exception as e:
            print(f"Error inserting feedback: {e}")
            return False
    
    @staticmethod
    async def get_meal_feedback(meal_id: str) -> Optional[Dict]:
        try:
            response = supabase.table('meal_feedback').select('*').eq('meal_id', meal_id).execute()
            return response.data[0] if response.data else None
        except Exception as e:
            print(f"Error getting feedback: {e}")
            return None
    
    @staticmethod
    async def get_all_feedback(limit: int = 100) -> List[Dict]:
        try:
            response = (supabase.table('meal_feedback')
                       .select('*')
                       .order('created_at', desc=True)
                       .limit(limit)
                       .execute())
            return response.data if response.data else []
        except Exception as e:
            print(f"Error getting feedback: {e}")
            return []
    
    @staticmethod
    async def get_feedback_by_user(user_id: str, limit: int = 100) -> List[Dict]:
        try:
            response = (supabase.table('meal_feedback')
                       .select('*')
                       .eq('user_id', user_id)
                       .order('created_at', desc=True)
                       .limit(limit)
                       .execute())
            return response.data if response.data else []
        except Exception as e:
            print(f"Error getting user feedback: {e}")
            return []
    
    # ==================== STATS ====================
    @staticmethod
    async def get_stats() -> Dict[str, int]:
        try:
            meals_count = await SupabaseDB.count_meals()
            users_count = await SupabaseDB.count_users()
            cgm_count = await SupabaseDB.count_cgm_readings()
            chat_count = await SupabaseDB.count_chat_sessions()
            return {
                "total_meals": meals_count,
                "total_users": users_count,
                "cgm_readings": cgm_count,
                "chat_sessions": chat_count
            }
        except Exception as e:
            print(f"Error getting stats: {e}")
            return {}
