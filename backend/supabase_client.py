"""Supabase database client wrapper for SweetSnap API"""
import os
from supabase import create_client, Client
from typing import List, Dict, Any, Optional
from datetime import datetime

SUPABASE_URL = os.environ.get('SUPABASE_URL', '')
SUPABASE_KEY = os.environ.get('SUPABASE_ANON_KEY', '')
supabase: Client = create_client(SUPABASE_URL, SUPABASE_KEY)


class SupabaseDB:
    """Wrapper for common database operations"""
    
    @staticmethod
    async def get_profile(user_id: Optional[str] = None) -> Optional[Dict]:
        """Get user profile"""
        try:
            response = supabase.table('profiles').select('*').limit(1).execute()
            return response.data[0] if response.data else None
        except Exception as e:
            print(f"Error getting profile: {e}")
            return None
    
    @staticmethod
    async def insert_profile(profile_data: Dict) -> bool:
        """Insert or replace user profile"""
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
    
    @staticmethod
    async def insert_meal(meal_data: Dict) -> bool:
        """Insert meal record"""
        try:
            supabase.table('meals').insert(meal_data).execute()
            return True
        except Exception as e:
            print(f"Error inserting meal: {e}")
            return False
    
    @staticmethod
    async def delete_meal(meal_id: str) -> bool:
        """Delete meal record"""
        try:
            supabase.table('meals').delete().eq('id', meal_id).execute()
            return True
        except Exception as e:
            print(f"Error deleting meal: {e}")
            return False
    
    @staticmethod
    async def get_meals(limit: int = 50, offset: int = 0) -> List[Dict]:
        """Get meals with pagination"""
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
        """Get single meal by ID"""
        try:
            response = supabase.table('meals').select('*').eq('id', meal_id).execute()
            return response.data[0] if response.data else None
        except Exception as e:
            print(f"Error getting meal: {e}")
            return None
    
    @staticmethod
    async def get_today_meals(date_str: str) -> List[Dict]:
        """Get meals for a specific day"""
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
    async def get_all_meals() -> List[Dict]:
        """Get all meals (up to 1000)"""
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
    async def insert_meal_analysis(analysis_data: Dict) -> bool:
        """Insert meal analysis"""
        try:
            supabase.table('meal_analyses').insert(analysis_data).execute()
            return True
        except Exception as e:
            print(f"Error inserting analysis: {e}")
            return False
    
    @staticmethod
    async def get_latest_analysis() -> Optional[Dict]:
        """Get latest meal analysis"""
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
    
    @staticmethod
    async def insert_cgm_reading(reading_data: Dict) -> bool:
        """Insert CGM reading"""
        try:
            supabase.table('cgm_readings').insert(reading_data).execute()
            return True
        except Exception as e:
            print(f"Error inserting CGM reading: {e}")
            return False
    
    @staticmethod
    async def get_latest_cgm() -> Optional[Dict]:
        """Get latest CGM reading"""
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
    async def insert_chat_message(message_data: Dict) -> bool:
        """Insert chat message"""
        try:
            supabase.table('chat_messages').insert(message_data).execute()
            return True
        except Exception as e:
            print(f"Error inserting message: {e}")
            return False
    
    @staticmethod
    async def get_chat_history(session_id: str, limit: int = 20) -> List[Dict]:
        """Get chat message history"""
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
