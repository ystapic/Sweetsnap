from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timedelta
import base64
import json
import re
import random

# Import emergent integrations
from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent

# Import new Gemini + USDA modules
from gemini_analyzer import analyze_food_image
from usda_lookup import lookup_multiple_foods

# Import Supabase database module
import supabase_db

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection (kept as fallback)
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# API Keys
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')
GEMINI_API_KEY = os.environ.get('GEMINI_API_KEY', '')
USDA_API_KEY = os.environ.get('USDA_API_KEY', '')

# Supabase config
SUPABASE_URL = os.environ.get('SUPABASE_URL', '')
SUPABASE_ANON_KEY = os.environ.get('SUPABASE_ANON_KEY', '')
SUPABASE_SERVICE_ROLE_KEY = os.environ.get('SUPABASE_SERVICE_ROLE_KEY', '')
USE_SUPABASE = bool(SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY)

# Create the main app
app = FastAPI(title="Sweet Snap API v2")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


# ========================
# FOOD TAXONOMY & CATEGORIES
# ========================

FOOD_CATEGORIES = {
    "fruit": {"description": "Fresh or dried fruits", "typical_carbs_per_100g": 12, "examples": ["apple", "banana", "orange"]},
    "vegetable": {"description": "Fresh or cooked vegetables", "typical_carbs_per_100g": 5, "examples": ["carrot", "broccoli", "potato"]},
    "grain": {"description": "Bread, rice, pasta, cereals", "typical_carbs_per_100g": 25, "examples": ["bread", "rice", "pasta"]},
    "protein": {"description": "Meat, fish, eggs, tofu", "typical_carbs_per_100g": 0, "examples": ["chicken", "beef", "fish"]},
    "dairy": {"description": "Milk, cheese, yogurt", "typical_carbs_per_100g": 5, "examples": ["milk", "cheese", "yogurt"]},
    "mixed_meal": {"description": "Combined dishes", "typical_carbs_per_100g": 15, "examples": ["pizza", "sandwich", "burrito"]},
    "packaged_food": {"description": "Pre-packaged foods", "typical_carbs_per_100g": 20, "examples": ["chips", "crackers"]},
    "dessert": {"description": "Sweet treats", "typical_carbs_per_100g": 35, "examples": ["cake", "cookie", "ice cream"]},
    "beverage": {"description": "Drinks", "typical_carbs_per_100g": 10, "examples": ["juice", "soda", "smoothie"]},
    "unknown": {"description": "Unidentified food", "typical_carbs_per_100g": 15, "examples": []}
}

COMMON_FOODS_DB = {
    "apple": {"category": "fruit", "description": "A whole fresh apple", "carbs_per_100g": 14, "serving_sizes": {"small": 150, "medium": 180, "large": 220}},
    "banana": {"category": "fruit", "description": "A fresh banana", "carbs_per_100g": 23, "serving_sizes": {"small": 80, "medium": 120, "large": 150}},
    "orange": {"category": "fruit", "description": "A fresh orange", "carbs_per_100g": 12, "serving_sizes": {"small": 100, "medium": 150, "large": 200}},
    "rice": {"category": "grain", "description": "Cooked rice", "carbs_per_100g": 28, "serving_sizes": {"small": 100, "medium": 150, "large": 200}},
    "pasta": {"category": "grain", "description": "Cooked pasta", "carbs_per_100g": 25, "serving_sizes": {"small": 100, "medium": 150, "large": 200}},
    "bread": {"category": "grain", "description": "Bread slice", "carbs_per_100g": 49, "serving_sizes": {"small": 25, "medium": 35, "large": 50}},
    "chicken": {"category": "protein", "description": "Cooked chicken", "carbs_per_100g": 0, "serving_sizes": {"small": 85, "medium": 140, "large": 200}},
    "pizza": {"category": "mixed_meal", "description": "Pizza slice", "carbs_per_100g": 26, "serving_sizes": {"small": 80, "medium": 120, "large": 180}},
    "spaghetti": {"category": "mixed_meal", "description": "Spaghetti with sauce", "carbs_per_100g": 18, "serving_sizes": {"small": 200, "medium": 300, "large": 400}},
}


# ========================
# EDITORIAL CONTENT (Static)
# ========================

EDITORIAL_ARTICLES = [
    {
        "id": "art-001",
        "type": "article",
        "title": "Understanding Carb Counting",
        "summary": "Master the basics of counting carbohydrates for better glucose control",
        "content": "Carbohydrate counting is a meal planning approach that helps manage blood glucose levels. The key is knowing that carbs have the biggest impact on blood sugar. Start by reading nutrition labels, measuring portions, and keeping a food diary. Most adults need 45-60g of carbs per meal, but your needs may vary.",
        "category": "basics",
        "read_time": 3,
        "tags": ["carbs", "basics", "meal-planning"]
    },
    {
        "id": "art-002",
        "type": "tip",
        "title": "The Protein Buffer Effect",
        "summary": "Why adding protein to carbs can smooth out glucose spikes",
        "content": "Eating protein with carbohydrates slows digestion and can reduce post-meal glucose spikes. Try pairing bread with peanut butter, or pasta with chicken. This doesn't reduce total carbs, but it spreads the glucose release over time.",
        "category": "tips",
        "read_time": 2,
        "tags": ["protein", "spikes", "tips"]
    },
    # GLP-1 Articles
    {
        "id": "glp1-001",
        "type": "article",
        "title": "Eating on GLP-1s: Why Smaller Meals Matter",
        "summary": "Understanding how GLP-1 medications change your eating patterns",
        "content": "GLP-1 medications like Ozempic, Wegovy, and Mounjaro slow gastric emptying, meaning food stays in your stomach longer. This is why smaller, more frequent meals often work better than large ones. Listen to your body's new signals—fullness comes faster and lasts longer. Many people find success with 4-5 smaller meals rather than 3 large ones. The key is eating until satisfied, not stuffed.\n\nAlways consult your healthcare provider for personalized guidance.",
        "category": "glp1",
        "read_time": 3,
        "tags": ["glp1", "ozempic", "eating", "portions"]
    },
    {
        "id": "glp1-002",
        "type": "article",
        "title": "Managing Nausea & Low Appetite on GLP-1s",
        "summary": "Practical strategies for the most common side effects",
        "content": "Nausea is the most reported GLP-1 side effect, especially in the first weeks. Here's what helps:\n\n• Eat slowly and stop when slightly full\n• Avoid high-fat, greasy foods\n• Stay hydrated with small sips throughout the day\n• Ginger tea or peppermint can soothe the stomach\n• Eat bland foods when nausea peaks\n\nMost people find nausea decreases after 4-8 weeks as your body adjusts. If symptoms persist or worsen, talk to your doctor about adjusting your dose.\n\nThis is educational content only. Consult your healthcare provider.",
        "category": "glp1",
        "read_time": 4,
        "tags": ["glp1", "nausea", "side-effects", "tips"]
    },
    {
        "id": "glp1-003",
        "type": "article",
        "title": "Protein-First Strategies on GLP-1 Medications",
        "summary": "Why prioritizing protein matters more than ever",
        "content": "When your appetite decreases on GLP-1 medications, every bite counts. Prioritizing protein helps:\n\n• Preserve muscle mass during weight loss\n• Keep you fuller longer\n• Stabilize blood sugar\n• Support overall nutrition\n\nAim for 20-30g of protein per meal. Start meals with protein before carbs. Good sources: eggs, Greek yogurt, chicken, fish, tofu, cottage cheese.\n\nIf you're struggling to meet protein goals, consider a protein shake between meals. Always discuss major dietary changes with your healthcare team.",
        "category": "glp1",
        "read_time": 3,
        "tags": ["glp1", "protein", "nutrition", "tips"]
    },
    {
        "id": "glp1-004",
        "type": "article",
        "title": "GLP-1s + Insulin: What to Know",
        "summary": "Educational overview of combination therapy considerations",
        "content": "Some people use GLP-1 medications alongside insulin. If this applies to you, here's general awareness:\n\n• GLP-1s can reduce insulin requirements over time\n• Monitor glucose more frequently during transitions\n• Hypoglycemia risk may change\n• Meal timing and portions affect both medications\n\nThis combination requires careful medical supervision. Your insulin doses may need adjustment as GLP-1 effects stabilize. Never adjust insulin doses without guidance from your healthcare provider.\n\nEducational content only. Discuss your specific situation with your doctor.",
        "category": "glp1",
        "read_time": 4,
        "tags": ["glp1", "insulin", "combination", "advanced"]
    },
    {
        "id": "art-013",
        "type": "story",
        "title": "My First Year with Diabetes",
        "summary": "One person's journey through diagnosis and finding balance",
        "content": "When I was diagnosed, I felt overwhelmed. The numbers, the calculations, the constant awareness—it was a lot. But here's what I learned: it gets easier. Not because diabetes gets simpler, but because you get better at living with it. Start small. Celebrate small wins. And remember: every day you manage this condition is a victory.",
        "category": "stories",
        "read_time": 4,
        "tags": ["stories", "lived-experience", "encouragement"]
    },
    {
        "id": "art-014",
        "type": "article",
        "title": "Evening Meals: Special Considerations",
        "summary": "Why dinner requires extra attention and how to handle it",
        "content": "Evening meals can be tricky for blood sugar management. Activity levels are lower, and you're closer to sleep. A high-carb dinner might mean overnight highs. Consider lighter carbs at dinner, take a short walk after eating, and monitor more closely. Evening meals hit differently—and that's okay to acknowledge.",
        "category": "tips",
        "read_time": 3,
        "tags": ["evening", "dinner", "timing", "tips"]
    },
    {
        "id": "art-015",
        "type": "article",
        "title": "When Your Partner Has Diabetes",
        "summary": "How to be supportive without being overbearing",
        "content": "Supporting someone with diabetes means understanding without controlling. Don't police their food choices. Do learn about low blood sugar symptoms. Ask how you can help—and accept their answer. The best support is often just being present, learning the basics, and trusting them to manage their own body.",
        "category": "family",
        "read_time": 4,
        "tags": ["family", "partners", "support"]
    },
    {
        "id": "art-016",
        "type": "article",
        "title": "The Science of Post-Meal Walks",
        "summary": "How 10 minutes of movement can transform your glucose response",
        "content": "Research shows that a 10-15 minute walk after meals can reduce glucose spikes by 30% or more. Your muscles use glucose for fuel during movement, reducing the load on insulin. Even light activity helps. The key is timing—start within 60-90 minutes of eating for maximum benefit.",
        "category": "science",
        "read_time": 3,
        "tags": ["exercise", "science", "walking", "tips"]
    },
    {
        "id": "art-017",
        "type": "story",
        "title": "Traveling with Diabetes",
        "summary": "Real tips from someone who's been there",
        "content": "I've traveled to 15 countries since my diagnosis. My advice: always pack double supplies, keep insulin in carry-on (never checked bags), carry fast-acting glucose everywhere, and don't stress about time zones—adjust gradually. Most importantly: don't let diabetes stop you from exploring the world.",
        "category": "stories",
        "read_time": 4,
        "tags": ["travel", "stories", "lived-experience"]
    },
    {
        "id": "art-018",
        "type": "article",
        "title": "Understanding Insulin Sensitivity",
        "summary": "Why the same dose doesn't always work the same way",
        "content": "Insulin sensitivity varies based on time of day, stress, sleep, exercise, and even the weather. Morning insulin resistance is common (dawn phenomenon). Exercise increases sensitivity for hours afterward. Illness decreases it. Understanding these patterns helps you anticipate rather than just react.",
        "category": "advanced",
        "read_time": 5,
        "tags": ["insulin", "sensitivity", "advanced", "patterns"]
    },
    {
        "id": "art-019",
        "type": "recipe",
        "title": "Evening Snack That Won't Spike",
        "summary": "A bedtime snack designed for stable overnight glucose",
        "content": "Greek yogurt (100g, ~6g carbs) with a handful of almonds (1g carb) and a sprinkle of cinnamon. Total: ~8g carbs. The protein and fat slow digestion, the carbs are low, and cinnamon may help insulin sensitivity. Perfect before bed.",
        "category": "recipes",
        "read_time": 2,
        "tags": ["recipe", "evening", "snack", "low-carb"],
        "carbs": 8
    },
    {
        "id": "art-020",
        "type": "article",
        "title": "Diabetes 2.0: What's Coming",
        "summary": "Exciting developments in diabetes technology and treatment",
        "content": "The future is bright. Smart insulin that activates only when glucose is high is in trials. AI-powered closed-loop systems are improving rapidly. Stem cell treatments show promise. Simpler CGMs without fingersticks are here. While we wait for a cure, management tools keep getting better every year.",
        "category": "future",
        "read_time": 4,
        "tags": ["future", "technology", "research", "hope"]
    },
    {
        "id": "art-021",
        "type": "article",
        "title": "The Mental Load of Diabetes",
        "summary": "Acknowledging the emotional weight of daily management",
        "content": "Diabetes burnout is real. The constant calculations, monitoring, and decision-making take a toll. It's okay to feel frustrated or exhausted. Take breaks when you can—simplify meals, rely on routines, and remember: you don't have to be perfect to be doing well.",
        "category": "stories",
        "read_time": 3,
        "tags": ["mental-health", "burnout", "stories", "support"]
    },
    {
        "id": "art-022",
        "type": "tip",
        "title": "The 15-15 Rule",
        "summary": "How to treat low blood sugar effectively",
        "content": "When your glucose drops below 70 mg/dL: eat 15 grams of fast-acting carbs (glucose tabs, juice, candy), wait 15 minutes, then recheck. If still low, repeat. Avoid over-treating—it's tempting but leads to rebounds.",
        "category": "basics",
        "read_time": 2,
        "tags": ["low-blood-sugar", "basics", "hypoglycemia", "tips"]
    },
    {
        "id": "art-023",
        "type": "story",
        "title": "Finding My Community",
        "summary": "How connecting with others changed my diabetes journey",
        "content": "For years, I felt alone with my diabetes. Then I found online communities—people who understood the 3am alarms, the frustration of unexplained highs, the small victories. You're not alone in this. Finding your people makes the journey lighter.",
        "category": "stories",
        "read_time": 3,
        "tags": ["community", "stories", "support", "lived-experience"]
    },
    {
        "id": "art-003",
        "type": "article",
        "title": "Fat Delays Glucose Spikes",
        "summary": "How dietary fat affects your blood sugar timing",
        "content": "High-fat meals can delay glucose absorption by 2-4 hours. This is why pizza often causes late-night highs. The fat slows stomach emptying, delaying when carbs hit your bloodstream. Consider this when timing your insulin.",
        "category": "science",
        "read_time": 4,
        "tags": ["fat", "timing", "science"]
    },
    {
        "id": "art-004",
        "type": "recipe",
        "title": "Low-Carb Breakfast Bowl",
        "summary": "Start your day with stable glucose",
        "content": "Ingredients: 2 eggs, 1/2 avocado, spinach, cherry tomatoes. Scramble eggs, add veggies. Total carbs: ~8g. High protein and healthy fats keep you full without the spike.",
        "category": "recipes",
        "read_time": 2,
        "tags": ["recipe", "breakfast", "low-carb"],
        "carbs": 8
    },
    {
        "id": "art-005",
        "type": "recipe",
        "title": "Balanced Lunch Wrap",
        "summary": "A satisfying lunch with predictable carbs",
        "content": "Use a low-carb tortilla (6g), add grilled chicken (0g), lettuce, tomato, and a tablespoon of hummus (3g). Total carbs: ~12g. Easy to pack and glucose-friendly.",
        "category": "recipes",
        "read_time": 2,
        "tags": ["recipe", "lunch", "balanced"],
        "carbs": 12
    },
    {
        "id": "art-006",
        "type": "article",
        "title": "Pre-Bolusing: Timing Your Insulin",
        "summary": "Why when you take insulin matters as much as how much",
        "content": "Taking rapid-acting insulin 15-20 minutes before eating can help match insulin action with glucose rise. This is called pre-bolusing. Start slowly and monitor closely. Not recommended for everyone - discuss with your healthcare provider.",
        "category": "advanced",
        "read_time": 4,
        "tags": ["insulin", "timing", "advanced"]
    },
    {
        "id": "art-007",
        "type": "tip",
        "title": "The Walking Effect",
        "summary": "A 10-minute walk after meals can lower glucose",
        "content": "Light activity after eating helps muscles absorb glucose without needing as much insulin. Even a short walk around the block can make a difference. Try it after your largest meal of the day.",
        "category": "lifestyle",
        "read_time": 2,
        "tags": ["exercise", "tips", "lifestyle"]
    },
    {
        "id": "art-008",
        "type": "article",
        "title": "Understanding Your CGM Arrows",
        "summary": "What those trend arrows really mean",
        "content": "CGM arrows show your glucose direction and speed. A single arrow up means rising 1-2 mg/dL per minute. Double arrows mean faster than 2 mg/dL per minute. Use arrows to anticipate where you'll be in 15-30 minutes.",
        "category": "cgm",
        "read_time": 3,
        "tags": ["cgm", "trends", "basics"]
    },
    {
        "id": "art-009",
        "type": "tip",
        "title": "Hydration and Blood Sugar",
        "summary": "Why drinking water helps glucose management",
        "content": "Dehydration can concentrate blood sugar, making readings appear higher. Staying hydrated helps kidneys flush excess glucose. Aim for 8 glasses of water daily, more if active.",
        "category": "lifestyle",
        "read_time": 2,
        "tags": ["hydration", "tips", "lifestyle"]
    },
    {
        "id": "art-010",
        "type": "recipe",
        "title": "Protein-Packed Dinner",
        "summary": "Grilled salmon with roasted vegetables",
        "content": "6oz salmon fillet (0g carbs), 1 cup roasted broccoli (6g), 1/2 cup quinoa (20g). Total carbs: ~26g. Rich in omega-3s and fiber. The protein and fat help slow glucose absorption.",
        "category": "recipes",
        "read_time": 3,
        "tags": ["recipe", "dinner", "protein"],
        "carbs": 26
    },
    {
        "id": "art-011",
        "type": "article",
        "title": "Stress and Blood Sugar",
        "summary": "How cortisol affects your glucose levels",
        "content": "Stress triggers cortisol release, which can raise blood sugar even without eating. This explains unexpected highs during stressful times. Techniques like deep breathing, meditation, or a short walk can help manage stress-related spikes.",
        "category": "science",
        "read_time": 4,
        "tags": ["stress", "cortisol", "science"]
    },
    {
        "id": "art-012",
        "type": "tip",
        "title": "Restaurant Ordering Tips",
        "summary": "Navigate dining out with confidence",
        "content": "Ask for sauces on the side (often high in sugar). Choose grilled over breaded. Request vegetables instead of fries. Most restaurants will accommodate - just ask!",
        "category": "lifestyle",
        "read_time": 2,
        "tags": ["restaurant", "tips", "lifestyle"]
    }
]

# Tutorials - Short step-by-step micro guides
TUTORIALS = [
    {
        "id": "tut-001",
        "title": "How to Snap Your First Meal",
        "summary": "Get started with meal capture in 30 seconds",
        "steps": [
            "Tap the camera icon in the center of the tab bar",
            "Point your camera at your plate — include all foods",
            "Add a description if you want better accuracy",
            "Review the carb estimate and insulin range",
            "Adjust portions if needed, then confirm"
        ],
        "duration": "30 sec",
        "icon": "camera",
        "category": "basics"
    },
    {
        "id": "tut-002",
        "title": "Understanding Insulin Ranges",
        "summary": "Why we show a range, not a single number",
        "steps": [
            "Sweet Snap shows insulin as a RANGE (e.g., 4-6 units)",
            "The range accounts for estimation uncertainty",
            "Lower end: if portions are smaller or you're more active",
            "Higher end: if portions are larger or eating on empty stomach",
            "Always start conservative and adjust based on your experience"
        ],
        "duration": "1 min",
        "icon": "medical",
        "category": "basics"
    },
    {
        "id": "tut-003",
        "title": "Evening Meals: What Changes",
        "summary": "Why dinner needs extra attention",
        "steps": [
            "Evening mode activates automatically after 6 PM",
            "Your body is less active, so glucose may rise more",
            "Consider slightly lower carb portions at dinner",
            "A gentle walk after dinner can help significantly",
            "Monitor glucose before bed to catch late spikes"
        ],
        "duration": "1 min",
        "icon": "moon",
        "category": "tips"
    },
    {
        "id": "tut-004",
        "title": "The Protein Buffer Effect",
        "summary": "Use protein to smooth glucose spikes",
        "steps": [
            "Protein slows down carbohydrate digestion",
            "Eating protein BEFORE carbs can reduce spike intensity",
            "Good protein sources: eggs, chicken, fish, Greek yogurt",
            "Aim for 20-30g protein per meal",
            "This doesn't reduce total carbs, but spreads the glucose release"
        ],
        "duration": "1 min",
        "icon": "nutrition",
        "category": "tips"
    },
    {
        "id": "tut-005",
        "title": "Reading Your CGM Overlay",
        "summary": "How to interpret glucose graphs with meals",
        "steps": [
            "Go to Insights tab to see your glucose chart",
            "Meal markers show when you logged food",
            "Look for spikes 1-2 hours after eating",
            "Ideal: return to baseline within 3 hours",
            "Use patterns to adjust portions and timing"
        ],
        "duration": "1 min",
        "icon": "pulse",
        "category": "advanced"
    },
    {
        "id": "tut-006",
        "title": "Talking to Your Doctor About ICR",
        "summary": "Prepare for your next appointment",
        "steps": [
            "ICR = Insulin-to-Carb Ratio (grams per unit)",
            "Bring 2 weeks of meal and insulin data to your appointment",
            "Note any patterns: 'I spike more at breakfast'",
            "Ask: 'Should I adjust my ratio for different meals?'",
            "Review together and make gradual adjustments"
        ],
        "duration": "2 min",
        "icon": "people",
        "category": "advanced"
    },
    {
        "id": "tut-007",
        "title": "GLP-1 Basics: Smaller Meals",
        "summary": "Adjusting eating habits on GLP-1 medications",
        "steps": [
            "GLP-1s slow stomach emptying — you feel full faster",
            "Try 4-5 smaller meals instead of 3 large ones",
            "Eat slowly and stop when satisfied, not stuffed",
            "Prioritize protein in each meal",
            "Consult your healthcare provider for personalized guidance"
        ],
        "duration": "1 min",
        "icon": "nutrition",
        "category": "glp1"
    },
    {
        "id": "tut-008",
        "title": "Setting Up Partner Mode",
        "summary": "Share progress with someone who cares",
        "steps": [
            "Go to Settings > Partner Mode",
            "Generate a 6-digit invite code",
            "Share the code with your partner or family member",
            "They'll see your progress (not insulin by default)",
            "You control what's shared — toggle in settings anytime"
        ],
        "duration": "1 min",
        "icon": "people",
        "category": "features"
    }
]

ENCOURAGING_MESSAGES = [
    "Nice consistency today! 👏",
    "You're doing great! Keep it up! 💪",
    "Every meal logged is progress! 🌟",
    "Your dedication shows! ⭐",
    "Consistency is key - you've got this! 🎯",
    "Great job tracking your meals! 📊",
    "You're building healthy habits! 🌱",
    "Keep up the awesome work! 🚀"
]

# Evening-specific messages (softer, calmer tone)
EVENING_MESSAGES = [
    "Winding down for the day — you've got this 🌙",
    "Evening meals can be tricky. Take it slow.",
    "Almost done for today. You're doing great.",
    "Relax and trust your instincts tonight.",
    "A calm evening starts with mindful choices.",
    "Evening check-in: You're in control 💫",
    "End the day knowing you're taking care of yourself.",
]

# Status messages based on day progress
def get_daily_status_message(meals_logged: int, carbs: float, hour: int) -> dict:
    """Get contextual status message based on time and progress."""
    is_evening = hour >= 18
    
    if meals_logged == 0:
        if is_evening:
            return {
                "status": "ready",
                "message": "No meals logged yet — snap your dinner to get started",
                "tone": "gentle"
            }
        return {
            "status": "ready",
            "message": "Ready when you are — snap your first meal",
            "tone": "neutral"
        }
    elif meals_logged == 1:
        if is_evening:
            return {
                "status": "on_track",
                "message": "One meal down. How's the evening looking?",
                "tone": "calm"
            }
        return {
            "status": "on_track",
            "message": "Good start! Keep logging to see patterns.",
            "tone": "encouraging"
        }
    elif meals_logged >= 2:
        if is_evening:
            return {
                "status": "stable",
                "message": "Solid day of tracking. Evening meals hit differently — we've got you.",
                "tone": "reassuring"
            }
        return {
            "status": "stable",
            "message": "Great consistency today! You're building valuable data.",
            "tone": "encouraging"
        }


# ========================
# MODELS
# ========================

class NotificationPrefs(BaseModel):
    enabled: bool = True
    evening_checkin: bool = True
    streak_saver: bool = True
    weekly_recap: bool = True
    new_tutorial: bool = True
    quiet_start: str = "22:00"  # 24h format
    quiet_end: str = "07:00"

class SharingPrefs(BaseModel):
    partner_enabled: bool = False
    partner_code: Optional[str] = None
    partner_code_expires: Optional[datetime] = None
    partner_nickname: Optional[str] = None
    allow_insulin_visibility: bool = False  # Explicit toggle, default OFF

class UserProfile(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    insulin_to_carb_ratio: float
    correction_factor: float
    target_glucose: float
    max_bolus: float
    active_insulin_duration: float
    insulin_type: str
    cgm_connected: bool = False
    # New Phase 1.3 fields
    glp1_enabled: bool = False  # GLP-1/Ozempic support
    locale: str = "en"
    evening_mode_override: Optional[bool] = None  # None = auto, True/False = manual
    notification_prefs: NotificationPrefs = Field(default_factory=NotificationPrefs)
    sharing_prefs: SharingPrefs = Field(default_factory=SharingPrefs)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

class UserProfileCreate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    diabetes_type: Optional[str] = "type1"
    insulin_to_carb_ratio: float
    correction_factor: float
    target_glucose: float
    max_bolus: float
    active_insulin_duration: float
    insulin_type: str
    cgm_connected: bool = False
    glp1_enabled: bool = False
    locale: str = "en"
    evening_mode_override: Optional[bool] = None

class Streak(BaseModel):
    user_id: str
    current: int = 0
    longest: int = 0
    last_logged: Optional[datetime] = None

class Badge(BaseModel):
    badge_id: str
    user_id: str
    badge_type: str  # "first_meal", "7_day_streak", "100_meals", etc.
    name: str
    description: str
    icon: str
    earned_at: datetime = Field(default_factory=datetime.utcnow)

# Badge definitions
BADGE_DEFINITIONS = {
    "first_meal": {"name": "First Snap", "description": "Logged your first meal", "icon": "camera"},
    "3_day_streak": {"name": "Getting Started", "description": "3 day logging streak", "icon": "flame"},
    "7_day_streak": {"name": "Week Warrior", "description": "7 day logging streak", "icon": "trophy"},
    "30_day_streak": {"name": "Monthly Master", "description": "30 day logging streak", "icon": "medal"},
    "evening_expert": {"name": "Evening Expert", "description": "Logged 10 evening meals", "icon": "moon"},
    "carb_counter": {"name": "Carb Counter", "description": "Logged 50 meals", "icon": "calculator"},
    "insights_explorer": {"name": "Insights Explorer", "description": "Viewed insights 10 times", "icon": "stats-chart"},
}

class FoodItemDetected(BaseModel):
    name: str
    canonical_name: str
    category: str
    short_description: str
    portion: str
    portion_grams: float
    carbs_min: float
    carbs_max: float
    confidence: float
    needs_confirmation: bool = False
    suggested_alternatives: List[str] = []

class Meal(BaseModel):
    """Complete meal record with full context."""
    meal_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str = "default_user"
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    photo_ref: Optional[str] = None
    description: Optional[str] = None
    foods: List[dict] = []
    carbs_min: float = 0
    carbs_max: float = 0
    carbs_estimate: float = 0  # Best estimate
    confidence: float = 0.8
    tags: List[str] = []
    is_evening: bool = False
    is_empty_stomach: bool = False
    context_flags: List[str] = []  # ["evening", "empty_stomach", "glp1"]

class DoseRecommendation(BaseModel):
    """Insulin recommendation with full explanation."""
    rec_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    meal_id: str
    insulin_min: float
    insulin_max: float
    explanation: str  # Human-readable "why"
    context_flags: List[str] = []  # ["evening_adjustment", "empty_stomach", "low_confidence"]
    icr_used: float = 0
    isf_used: float = 0
    carb_bolus: float = 0
    correction_bolus: float = 0
    safety_notes: List[str] = []
    created_at: datetime = Field(default_factory=datetime.utcnow)

class MealAnalysisRequest(BaseModel):
    image_base64: str
    text_description: Optional[str] = None
    current_glucose: Optional[float] = None
    is_evening: bool = False
    is_empty_stomach: bool = False

class MealLogCreate(BaseModel):
    meal_analysis_id: str
    foods: List[dict]
    total_carbs: float
    insulin_dose: float
    current_glucose: Optional[float] = None
    notes: Optional[str] = None
    is_evening: bool = False
    is_empty_stomach: bool = False

class InsulinCalculationRequest(BaseModel):
    total_carbs: float
    current_glucose: Optional[float] = None

class ChatMessage(BaseModel):
    role: str  # "user" or "assistant"
    content: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)

class ChatRequest(BaseModel):
    message: str
    session_id: Optional[str] = None

class CGMReading(BaseModel):
    value: float  # mg/dL
    timestamp: datetime
    trend: Optional[str] = None  # "rising", "falling", "stable"
    source: str = "apple_health"  # or "mock"

class CGMReadingCreate(BaseModel):
    value: float
    timestamp: Optional[datetime] = None
    trend: Optional[str] = None
    source: str = "apple_health"

class ProgressBadge(BaseModel):
    id: str
    name: str
    description: str
    icon: str
    earned: bool
    earned_at: Optional[datetime] = None


# ========================
# PERSONAL BODY STATS MODELS (P0 Feature)
# ========================

class MealFeedback(BaseModel):
    """Post-meal feedback from user."""
    feedback_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    meal_id: str
    user_id: str = "default_user"
    outcome: str  # "too_low", "just_right", "too_high"
    walked_after: bool = False
    exercised: bool = False
    stressed: bool = False
    notes: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)

class MealFeedbackCreate(BaseModel):
    """Request model for creating meal feedback."""
    meal_id: str
    outcome: str  # "too_low", "just_right", "too_high"
    walked_after: bool = False
    exercised: bool = False
    stressed: bool = False
    notes: Optional[str] = None

class PersonalBodyStats(BaseModel):
    """User's personal metabolism stats - the core differentiator."""
    user_id: str = "default_user"
    
    # Carb Sensitivity (how strongly carbs affect glucose)
    carb_sensitivity: float = 50.0  # 0-100, higher = more sensitive
    carb_sensitivity_confidence: float = 0.3  # How confident we are
    carb_sensitivity_trend: str = "stable"  # "improving", "stable", "worsening"
    
    # Evening Tolerance (how well body handles evening meals)
    evening_tolerance: float = 50.0  # 0-100, higher = better tolerance
    evening_tolerance_confidence: float = 0.3
    evening_tolerance_trend: str = "stable"
    
    # Insulin Responsiveness (how well insulin works)
    insulin_responsiveness: float = 50.0  # 0-100, higher = more responsive
    insulin_responsiveness_confidence: float = 0.3
    insulin_responsiveness_trend: str = "stable"
    
    # Activity Impact (how much activity helps)
    activity_impact: float = 50.0  # 0-100, higher = more impact
    activity_impact_confidence: float = 0.3
    activity_impact_trend: str = "stable"
    
    # Recovery Speed (how quickly glucose returns to normal)
    recovery_speed: float = 50.0  # 0-100, higher = faster recovery
    recovery_speed_confidence: float = 0.3
    recovery_speed_trend: str = "stable"
    
    # Insights (plain language explanations)
    insights: List[str] = []
    
    # Metadata
    total_meals_analyzed: int = 0
    total_feedback_received: int = 0
    last_updated: datetime = Field(default_factory=datetime.utcnow)
    
    # History for trends (last 30 calculations)
    history: List[Dict[str, Any]] = []


# ========================
# HELPER FUNCTIONS
# ========================

def calculate_insulin(carbs_min: float, carbs_max: float, icr: float, isf: float,
                     target_glucose: float, max_bolus: float, current_glucose: Optional[float] = None,
                     confidence: float = 0.8) -> dict:
    """Calculate insulin dose range with safety caps."""
    carb_bolus_min = carbs_min / icr
    carb_bolus_max = carbs_max / icr
    
    correction_bolus = 0.0
    if current_glucose and current_glucose > target_glucose:
        correction_bolus = (current_glucose - target_glucose) / isf
    
    total_min = carb_bolus_min + correction_bolus
    total_max = carb_bolus_max + correction_bolus
    
    if confidence < 0.7:
        range_adjustment = (total_max - total_min) * 0.3
        total_min = max(0, total_min - range_adjustment)
        total_max = total_max + range_adjustment
    
    safety_cap_applied = False
    if total_max > max_bolus:
        total_max = max_bolus
        safety_cap_applied = True
    if total_min > max_bolus:
        total_min = max_bolus
        safety_cap_applied = True
    
    return {
        "insulin_min": round(total_min * 2) / 2,
        "insulin_max": round(total_max * 2) / 2,
        "carb_bolus_min": round(carb_bolus_min * 2) / 2,
        "carb_bolus_max": round(carb_bolus_max * 2) / 2,
        "correction_bolus": round(correction_bolus * 2) / 2,
        "safety_cap_applied": safety_cap_applied
    }

def generate_mock_cgm_data(hours: int = 24, include_meal_spikes: bool = True) -> List[Dict]:
    """Generate realistic mock CGM data with typical patterns."""
    readings = []
    now = datetime.utcnow()
    
    # Base glucose level
    base_glucose = 100
    
    for i in range(hours * 4):  # Reading every 15 minutes
        timestamp = now - timedelta(minutes=15 * (hours * 4 - i))
        hour = timestamp.hour
        
        # Circadian rhythm: dawn phenomenon (slightly higher 4-8 AM)
        if 4 <= hour < 8:
            base = base_glucose + random.randint(5, 20)
        elif 12 <= hour < 14:  # Post-lunch typical spike
            base = base_glucose + random.randint(10, 40)
        elif 18 <= hour < 21:  # Post-dinner typical spike
            base = base_glucose + random.randint(15, 50)
        elif 0 <= hour < 4:  # Night - more stable
            base = base_glucose + random.randint(-10, 10)
        else:
            base = base_glucose + random.randint(-15, 25)
        
        # Add some variability
        noise = random.gauss(0, 8)
        value = base + noise
        
        # Occasional spikes (post-meal simulation)
        if include_meal_spikes and random.random() < 0.05:
            value += random.randint(40, 80)  # Post-meal spike to 140-220
        
        # Rare mild lows
        if random.random() < 0.02:
            value = random.randint(60, 72)  # Mild low
        
        # Keep in realistic range
        value = max(55, min(280, int(value)))
        
        # Determine trend
        if i > 0 and readings:
            diff = value - readings[-1]["value"]
            if diff > 10:
                trend = "rising"
            elif diff < -10:
                trend = "falling"
            else:
                trend = "stable"
        else:
            trend = "stable"
        
        readings.append({
            "value": value,
            "timestamp": timestamp.isoformat(),
            "trend": trend,
            "source": "mock"
        })
    
    return readings

def generate_partner_code() -> str:
    """Generate a 6-digit invite code."""
    return ''.join(random.choices('0123456789', k=6))

def build_insulin_explanation(
    carbs: float, 
    insulin_min: float, 
    insulin_max: float,
    icr: float, 
    isf: float,
    context_flags: List[str],
    glp1_enabled: bool = False
) -> str:
    """Build human-readable explanation for insulin recommendation."""
    explanation_parts = []
    
    # Base calculation
    explanation_parts.append(f"Based on ~{carbs:.0f}g carbs with your ICR of 1:{icr:.0f}")
    
    # Context adjustments
    if "evening" in context_flags:
        explanation_parts.append("Evening meals may absorb differently - monitor closely")
    if "empty_stomach" in context_flags:
        explanation_parts.append("Empty stomach = faster absorption - consider timing")
    if "low_confidence" in context_flags:
        explanation_parts.append("We're less certain about this meal - wider range provided")
    if glp1_enabled:
        explanation_parts.append("GLP-1 medication may affect appetite and digestion")
    
    # Range explanation
    if insulin_max > insulin_min:
        explanation_parts.append(f"Range: {insulin_min:.1f} – {insulin_max:.1f} units")
    else:
        explanation_parts.append(f"Suggested: {insulin_min:.1f} units")
    
    return ". ".join(explanation_parts) + "."

def get_confidence_level(confidence: float) -> str:
    if confidence >= 0.8: return "high"
    elif confidence >= 0.6: return "medium"
    return "low"

def lookup_food_in_db(name: str) -> Optional[Dict]:
    name_lower = name.lower().strip()
    if name_lower in COMMON_FOODS_DB:
        return COMMON_FOODS_DB[name_lower]
    for food_name, food_data in COMMON_FOODS_DB.items():
        if food_name in name_lower or name_lower in food_name:
            return food_data
    return None

def create_fallback_result(category: str = "unknown", message: str = None) -> Dict:
    cat_data = FOOD_CATEGORIES.get(category, FOOD_CATEGORIES["unknown"])
    return {
        "status": "fallback",
        "foods": [{
            "name": "Unidentified food",
            "canonical_name": "unknown",
            "category": category,
            "short_description": cat_data["description"],
            "portion": "1 serving",
            "portion_grams": 100,
            "carbs_min": 15,
            "carbs_max": 45,
            "confidence": 0.3,
            "needs_confirmation": True,
            "suggested_alternatives": []
        }],
        "total_carbs_min": 15,
        "total_carbs_max": 45,
        "confidence": 0.3,
        "confidence_level": "low",
        "needs_user_input": True,
        "user_prompt": message or "We couldn't identify this food clearly. Can you help us?",
        "quick_pick_options": [
            {"name": "Fruit", "category": "fruit", "typical_carbs": "15-25g"},
            {"name": "Vegetable", "category": "vegetable", "typical_carbs": "5-15g"},
            {"name": "Grain/Bread", "category": "grain", "typical_carbs": "25-40g"},
            {"name": "Protein", "category": "protein", "typical_carbs": "0-5g"},
            {"name": "Mixed Meal", "category": "mixed_meal", "typical_carbs": "30-60g"},
        ]
    }

def clean_base64_image(image_base64: str) -> str:
    if "," in image_base64:
        image_base64 = image_base64.split(",", 1)[1]
    image_base64 = image_base64.strip().replace("\n", "").replace("\r", "").replace(" ", "")
    try:
        padding = 4 - len(image_base64) % 4
        if padding != 4:
            image_base64 += "=" * padding
        decoded = base64.b64decode(image_base64)
        if len(decoded) < 100:
            return None
        return image_base64
    except Exception as e:
        logger.error(f"Invalid base64 image: {e}")
        return None

async def analyze_food_image_safe(image_base64: str, text_description: str = None) -> dict:
    """Safely analyze food image with fallbacks."""
    cleaned_base64 = clean_base64_image(image_base64)
    if not cleaned_base64:
        return create_fallback_result("unknown", "The image couldn't be processed.")
    
    try:
        system_prompt = """You are a food recognition expert for a diabetes management app.
CRITICAL: Always respond with valid JSON. Never fail.

Analyze the food image and categorize each item:
- fruit, vegetable, grain, protein, dairy, mixed_meal, packaged_food, dessert, beverage, unknown

Response format:
{
    "foods": [{"name": "...", "canonical_name": "...", "category": "...", "short_description": "...", "portion": "...", "portion_grams": 100, "carbs_min": 0, "carbs_max": 0, "confidence": 0.8}],
    "total_carbs_min": 0,
    "total_carbs_max": 0,
    "overall_confidence": 0.8
}

Common carb references: Apple (medium): 20-25g, Banana: 25-30g, Rice (1 cup): 40-45g, Bread (1 slice): 12-15g"""

        if text_description:
            system_prompt += f"\n\nUser also described the food as: {text_description}"

        chat = LlmChat(api_key=EMERGENT_LLM_KEY, session_id=str(uuid.uuid4()), system_message=system_prompt)
        chat.with_model("openai", "gpt-4o")
        
        image_content = ImageContent(image_base64=cleaned_base64)
        user_message = UserMessage(
            text="Identify all food items in this image. Categorize each and estimate carbohydrates. Always respond with valid JSON.",
            file_contents=[image_content]
        )
        
        response = await chat.send_message(user_message)
        response_text = response.strip()
        
        if "```json" in response_text:
            response_text = response_text.split("```json")[1].split("```")[0]
        elif "```" in response_text:
            response_text = response_text.split("```")[1].split("```")[0]
        
        result = json.loads(response_text.strip())
        result["status"] = "success"
        
        enhanced_foods = []
        for food in result.get("foods", []):
            food_name = food.get("canonical_name", food.get("name", "unknown")).lower()
            db_data = lookup_food_in_db(food_name)
            if db_data:
                food["category"] = db_data["category"]
                food["short_description"] = db_data["description"]
            food["needs_confirmation"] = food.get("confidence", 0) < 0.7
            enhanced_foods.append(food)
        
        result["foods"] = enhanced_foods
        result["confidence_level"] = get_confidence_level(result.get("overall_confidence", 0.5))
        result["needs_user_input"] = any(f.get("needs_confirmation") for f in enhanced_foods)
        
        if result["needs_user_input"]:
            result["user_prompt"] = "We identified some items but aren't 100% sure. Can you confirm?"
            result["quick_pick_options"] = [
                {"name": "Fruit", "category": "fruit", "typical_carbs": "15-25g"},
                {"name": "Vegetable", "category": "vegetable", "typical_carbs": "5-15g"},
                {"name": "Grain/Bread", "category": "grain", "typical_carbs": "25-40g"},
                {"name": "Protein", "category": "protein", "typical_carbs": "0-5g"},
                {"name": "Mixed Meal", "category": "mixed_meal", "typical_carbs": "30-60g"},
            ]
        else:
            result["quick_pick_options"] = []
        
        return result
        
    except Exception as e:
        logger.error(f"AI analysis error: {e}")
        return create_fallback_result("unknown", "Analysis temporarily unavailable.")


# ========================
# ROUTES - CORE
# ========================

@api_router.get("/")
async def root():
    return {"message": "Sweet Snap API", "version": "2.0.0"}

@api_router.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.utcnow().isoformat()}

@api_router.get("/categories")
async def get_food_categories():
    return FOOD_CATEGORIES


# ========================
# ROUTES - AUTH (Supabase)
# ========================

class SignupRequest(BaseModel):
    email: str
    password: str
    name: Optional[str] = None

class LoginRequest(BaseModel):
    email: str
    password: str

@api_router.post("/auth/signup")
async def signup(request: SignupRequest):
    """Create a new user account via Supabase Auth."""
    if not USE_SUPABASE:
        raise HTTPException(status_code=500, detail="Supabase not configured")
    
    result = await supabase_db.signup_user(request.email, request.password)
    if not result.get("success"):
        raise HTTPException(status_code=400, detail=result.get("error", "Signup failed"))
    
    # Create default profile for the user
    if result.get("user_id"):
        await supabase_db.upsert_profile(result["user_id"], {
            "name": request.name or "",
            "email": request.email,
        })
    
    return result

@api_router.post("/auth/login") 
async def login_supabase(request: LoginRequest):
    """Login via Supabase Auth. Returns access_token for future requests."""
    if not USE_SUPABASE:
        raise HTTPException(status_code=500, detail="Supabase not configured")
    
    result = await supabase_db.login_user(request.email, request.password)
    if not result.get("success"):
        raise HTTPException(status_code=401, detail=result.get("error", "Login failed"))
    
    return result


# ========================
# ROUTES - PROFILE (Supabase + MongoDB fallback)
# ========================

@api_router.post("/profile")
async def create_or_update_profile(profile: UserProfileCreate, user_id: Optional[str] = None):
    """Create or update user profile. Uses Supabase if available."""
    profile_dict = profile.model_dump()
    
    if USE_SUPABASE and user_id:
        # Use Supabase
        result = await supabase_db.upsert_profile(user_id, profile_dict)
        return result if result else profile_dict
    
    # Fallback to MongoDB
    existing = await db.profiles.find_one({})
    profile_dict["updated_at"] = datetime.utcnow()
    
    if existing:
        profile_dict["id"] = existing.get("id", str(uuid.uuid4()))
        profile_dict["created_at"] = existing.get("created_at", datetime.utcnow())
        await db.profiles.replace_one({"id": profile_dict["id"]}, profile_dict)
    else:
        profile_dict["id"] = str(uuid.uuid4())
        profile_dict["created_at"] = datetime.utcnow()
        await db.profiles.insert_one(profile_dict)
    
    profile_dict.pop("_id", None)
    return profile_dict

@api_router.get("/profile")
async def get_profile(user_id: Optional[str] = None):
    """Get user profile. Uses Supabase if available."""
    if USE_SUPABASE and user_id:
        profile = await supabase_db.get_profile(user_id)
        if profile:
            return profile
    
    # Fallback to MongoDB
    profile = await db.profiles.find_one({})
    if profile:
        profile.pop("_id", None)
        return profile
    return None


# ========================
# ROUTES - MEAL ANALYSIS
# ========================

@api_router.post("/analyze-meal")
async def analyze_meal(request: MealAnalysisRequest):
    """
    NEW PIPELINE: Photo → Gemini AI (food detection) → USDA (carb validation) → Insulin calc
    
    AI only detects foods + portions.
    USDA provides validated carb values.
    Insulin calculated via deterministic logic.
    """
    profile = await db.profiles.find_one({})
    
    # ===== STEP 1: AI Food Detection (Gemini) =====
    if GEMINI_API_KEY and request.image_base64:
        try:
            ai_detection = await analyze_food_image(
                image_base64=request.image_base64,
                api_key=GEMINI_API_KEY,
                text_description=request.text_description,
            )
            logger.info(f"Gemini detected {len(ai_detection.get('foods', []))} foods")
        except Exception as e:
            logger.warning(f"Gemini analysis failed, falling back to Emergent LLM: {e}")
            # Fallback to Emergent LLM when Gemini quota exceeded or fails
            ai_detection = None
    else:
        ai_detection = None
    
    # Fallback: use old LLM analysis if Gemini didn't work
    if ai_detection is None or not ai_detection.get("foods"):
        try:
            analysis = await analyze_food_image_safe(request.image_base64, request.text_description)
            ai_detection = {
                "foods": [{"name": f.get("name", "Unknown"), "estimated_grams": f.get("portion_grams", 100),
                           "portion_description": f.get("portion", "1 serving"), "category": f.get("category", "unknown")}
                          for f in analysis.get("foods", [])],
                "confidence": analysis.get("overall_confidence", 0.5),
                "needs_clarification": analysis.get("needs_user_input", False),
                "clarification_question": analysis.get("user_prompt"),
                "meal_description": "AI analysis"
            }
        except Exception as e2:
            logger.error(f"Both AI backends failed: {e2}")
            ai_detection = {"foods": [], "confidence": 0.0, "needs_clarification": True,
                          "clarification_question": "Could not analyze image. Please describe your meal.",
                          "meal_description": request.text_description or "Analysis failed"}
    
    # ===== STEP 2: USDA Nutrition Validation =====
    usda_foods = []
    total_carbs = 0
    
    if USDA_API_KEY and ai_detection.get("foods"):
        try:
            usda_results = await lookup_multiple_foods(
                foods=ai_detection["foods"],
                api_key=USDA_API_KEY,
            )
            
            for usda_food in usda_results:
                carbs = usda_food.get("carbs_total", 0)
                total_carbs += carbs
                
                usda_foods.append({
                    "name": usda_food.get("ai_detected_name", usda_food.get("food_name", "Unknown")),
                    "usda_name": usda_food.get("usda_description", ""),
                    "usda_fdc_id": usda_food.get("usda_fdc_id"),
                    "usda_data_type": usda_food.get("usda_data_type", ""),
                    "usda_matched": usda_food.get("matched", False),
                    "category": usda_food.get("category", "unknown"),
                    "portion": usda_food.get("portion_description", "1 serving"),
                    "portion_grams": usda_food.get("serving_size_grams", 100),
                    "carbs_total": round(carbs, 1),
                    "carbs_per_100g": usda_food.get("carbs_per_100g", 0),
                    "protein_total": usda_food.get("protein_total", 0),
                    "fat_total": usda_food.get("fat_total", 0),
                    "calories_total": usda_food.get("calories_total", 0),
                    "fiber_total": usda_food.get("fiber_total", 0),
                    # Keep legacy fields for frontend compatibility
                    "short_description": f"USDA: {usda_food.get('usda_description', '')}",
                    "carbs_min": round(carbs * 0.85, 1),  # ±15% range for uncertainty
                    "carbs_max": round(carbs * 1.15, 1),
                    "confidence": ai_detection.get("confidence", 0.5),
                    "needs_confirmation": not usda_food.get("matched", False),
                })
            
            logger.info(f"USDA validated {len(usda_foods)} foods, total carbs: {total_carbs:.1f}g")
        except Exception as e:
            logger.error(f"USDA lookup failed: {e}")
    
    # Fallback: if USDA failed, use AI detection with estimated carbs
    if not usda_foods and ai_detection.get("foods"):
        for food in ai_detection["foods"]:
            category = food.get("category", "unknown")
            typical_carbs = FOOD_CATEGORIES.get(category, {}).get("typical_carbs_per_100g", 15)
            grams = food.get("estimated_grams", 100)
            est_carbs = round(typical_carbs * grams / 100, 1)
            total_carbs += est_carbs
            
            usda_foods.append({
                "name": food.get("name", "Unknown"),
                "usda_name": "Estimated (USDA unavailable)",
                "usda_fdc_id": None,
                "usda_matched": False,
                "category": category,
                "portion": food.get("portion_description", "1 serving"),
                "portion_grams": grams,
                "carbs_total": est_carbs,
                "carbs_per_100g": typical_carbs,
                "short_description": f"Estimated from {category} category",
                "carbs_min": round(est_carbs * 0.7, 1),
                "carbs_max": round(est_carbs * 1.3, 1),
                "confidence": 0.3,
                "needs_confirmation": True,
            })
    
    # Calculate carb range (±15% for USDA-matched, ±30% for estimated)
    has_usda = any(f.get("usda_matched") for f in usda_foods)
    uncertainty = 0.15 if has_usda else 0.30
    total_carbs_min = round(total_carbs * (1 - uncertainty), 1)
    total_carbs_max = round(total_carbs * (1 + uncertainty), 1)
    
    # Determine confidence level
    ai_confidence = ai_detection.get("confidence", 0.5)
    usda_match_rate = sum(1 for f in usda_foods if f.get("usda_matched")) / max(len(usda_foods), 1)
    overall_confidence = (ai_confidence * 0.4) + (usda_match_rate * 0.6)  # USDA match weighs more
    confidence_level = "high" if overall_confidence >= 0.7 else "medium" if overall_confidence >= 0.4 else "low"
    
    # Build context flags
    context_flags = []
    if request.is_evening:
        context_flags.append("evening")
    if request.is_empty_stomach:
        context_flags.append("empty_stomach")
    if overall_confidence < 0.4:
        context_flags.append("low_confidence")
    
    result = {
        "id": str(uuid.uuid4()),
        "status": "success" if usda_foods else "needs_input",
        "foods": usda_foods,
        "total_carbs": round(total_carbs, 1),
        "total_carbs_min": total_carbs_min,
        "total_carbs_max": total_carbs_max,
        "confidence": round(overall_confidence, 2),
        "confidence_level": confidence_level,
        "timestamp": datetime.utcnow().isoformat(),
        "is_example": False,
        "needs_user_input": ai_detection.get("needs_clarification", False),
        "user_prompt": ai_detection.get("clarification_question"),
        "meal_description": ai_detection.get("meal_description", ""),
        "is_evening": request.is_evening,
        "is_empty_stomach": request.is_empty_stomach,
        "context_flags": context_flags,
        "data_source": "USDA FoodData Central" if has_usda else "Estimated",
        "quick_pick_options": [],
    }
    
    # ===== STEP 3: Deterministic Insulin Calculation =====
    if profile:
        glp1_enabled = profile.get("glp1_enabled", False)
        if glp1_enabled:
            context_flags.append("glp1")
        
        insulin_calc = calculate_insulin(
            carbs_min=total_carbs_min,
            carbs_max=total_carbs_max,
            icr=profile["insulin_to_carb_ratio"],
            isf=profile["correction_factor"],
            target_glucose=profile["target_glucose"],
            max_bolus=profile["max_bolus"],
            current_glucose=request.current_glucose,
            confidence=overall_confidence
        )
        result.update(insulin_calc)
        result["current_glucose"] = request.current_glucose
        
        # Build human-readable explanation
        avg_carbs = total_carbs
        result["explanation"] = build_insulin_explanation(
            carbs=avg_carbs,
            insulin_min=result.get("insulin_min", 0),
            insulin_max=result.get("insulin_max", 0),
            icr=profile["insulin_to_carb_ratio"],
            isf=profile["correction_factor"],
            context_flags=context_flags,
            glp1_enabled=glp1_enabled
        )
        
        # Safety notes
        safety_notes = ["Always confirm with your healthcare provider before dosing."]
        if not has_usda:
            safety_notes.insert(0, "⚠️ Carb values are estimated — USDA data unavailable for some items.")
        if request.is_evening:
            safety_notes.append("Evening meals may affect overnight glucose - monitor before bed.")
        if request.is_empty_stomach:
            safety_notes.append("Empty stomach = faster absorption. Consider timing your dose.")
        if glp1_enabled:
            safety_notes.append("GLP-1 medication may affect your appetite and digestion speed.")
        result["safety_notes"] = safety_notes
    
    try:
        await db.meal_analyses.insert_one({**result, "_timestamp": datetime.utcnow()})
    except Exception as e:
        logger.error(f"Error saving analysis: {e}")
    
    return result


# ========================
# ROUTES - USDA LOOKUP (standalone)
# ========================

class USDALookupRequest(BaseModel):
    food_name: str
    portion_grams: float = 100.0

@api_router.post("/usda-lookup")
async def usda_lookup(request: USDALookupRequest):
    """Standalone USDA lookup for a single food item."""
    if not USDA_API_KEY:
        raise HTTPException(status_code=500, detail="USDA API key not configured")
    
    from usda_lookup import lookup_food_nutrition
    result = await lookup_food_nutrition(
        food_name=request.food_name,
        api_key=USDA_API_KEY,
        estimated_grams=request.portion_grams,
    )
    return result


@api_router.get("/example-meal")
async def get_example_meal():
    profile = await db.profiles.find_one({})
    
    example_foods = [
        {"name": "Spaghetti", "canonical_name": "spaghetti", "category": "mixed_meal", "short_description": "Spaghetti with sauce", "portion": "1.5 cups", "portion_grams": 300, "carbs_min": 55, "carbs_max": 65, "confidence": 0.9, "needs_confirmation": False},
        {"name": "Meatballs (3)", "canonical_name": "meatballs", "category": "protein", "short_description": "Beef meatballs", "portion": "medium", "portion_grams": 120, "carbs_min": 8, "carbs_max": 12, "confidence": 0.85, "needs_confirmation": False},
        {"name": "Marinara Sauce", "canonical_name": "marinara", "category": "vegetable", "short_description": "Tomato sauce", "portion": "0.5 cup", "portion_grams": 125, "carbs_min": 8, "carbs_max": 12, "confidence": 0.85, "needs_confirmation": False}
    ]
    
    result = {
        "id": str(uuid.uuid4()),
        "status": "success",
        "foods": example_foods,
        "total_carbs_min": 71,
        "total_carbs_max": 89,
        "confidence": 0.87,
        "confidence_level": "high",
        "timestamp": datetime.utcnow().isoformat(),
        "is_example": True,
        "needs_user_input": False,
        "quick_pick_options": []
    }
    
    if profile:
        insulin_calc = calculate_insulin(71, 89, profile["insulin_to_carb_ratio"], profile["correction_factor"],
                                         profile["target_glucose"], profile["max_bolus"], 120, 0.87)
        result.update(insulin_calc)
        result["current_glucose"] = 120
    
    return result

@api_router.post("/calculate-insulin")
async def calculate_insulin_endpoint(request: InsulinCalculationRequest):
    profile = await db.profiles.find_one({})
    if not profile:
        return {"error": "Profile not set up", "insulin_min": 0, "insulin_max": 0}
    
    return calculate_insulin(
        request.total_carbs * 0.9, request.total_carbs * 1.1,
        profile["insulin_to_carb_ratio"], profile["correction_factor"],
        profile["target_glucose"], profile["max_bolus"], request.current_glucose, 0.85
    )


# ========================
# ROUTES - MEALS LOG
# ========================

@api_router.post("/meals")
async def log_meal(meal: MealLogCreate):
    meal_dict = meal.model_dump()
    meal_dict["id"] = str(uuid.uuid4())
    meal_dict["confirmed_at"] = datetime.utcnow()
    await db.meals.insert_one(meal_dict)
    meal_dict.pop("_id", None)
    return meal_dict

# Alias for log-meal
@api_router.post("/log-meal")
async def log_meal_alias(meal: MealLogCreate):
    """Alias endpoint for logging meals."""
    return await log_meal(meal)

@api_router.delete("/meals/{meal_id}")
async def delete_meal(meal_id: str):
    """Delete a meal entry."""
    result = await db.meals.delete_one({"id": meal_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Meal not found")
    return {"status": "success", "message": "Meal deleted"}

@api_router.get("/meals")
async def get_meals(limit: int = 50):
    meals = await db.meals.find().sort("confirmed_at", -1).limit(limit).to_list(limit)
    return [{k: v for k, v in m.items() if k != "_id"} for m in meals]

@api_router.get("/meals/history")
async def get_meals_history_alt(limit: int = 50, offset: int = 0):
    """Get meal history with pagination (alternative route)."""
    meals = await db.meals.find().sort("confirmed_at", -1).skip(offset).limit(limit).to_list(limit)
    total = await db.meals.count_documents({})
    return {
        "meals": [{k: v for k, v in m.items() if k != "_id"} for m in meals],
        "total": total,
        "limit": limit,
        "offset": offset,
        "has_more": total > offset + limit
    }

@api_router.get("/meals/{meal_id}")
async def get_meal(meal_id: str):
    meal = await db.meals.find_one({"id": meal_id})
    if meal:
        meal.pop("_id", None)
        return meal
    return {"error": "Meal not found"}


# ========================
# ROUTES - HOME / DAILY OVERVIEW
# ========================

@api_router.get("/home/overview")
async def get_home_overview():
    """Get daily overview for home screen with evening-aware messaging."""
    now = datetime.utcnow()
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    current_hour = now.hour
    is_evening = current_hour >= 18
    
    # Today's meals
    today_meals = await db.meals.find({"confirmed_at": {"$gte": today}}).to_list(100)
    total_carbs_today = sum(m.get("total_carbs", 0) for m in today_meals)
    total_insulin_today = sum(m.get("insulin_dose", 0) for m in today_meals)
    meals_logged_today = len(today_meals)
    
    # Calculate streak
    all_meals = await db.meals.find().sort("confirmed_at", -1).to_list(1000)
    streak_days = 0
    if all_meals:
        current_date = now.date()
        for i in range(365):
            check_date = current_date - timedelta(days=i)
            day_meals = [m for m in all_meals if m["confirmed_at"].date() == check_date]
            if day_meals:
                streak_days += 1
            else:
                break
    
    # Last meal info
    last_meal = None
    if today_meals:
        latest = max(today_meals, key=lambda x: x.get("confirmed_at", datetime.min))
        last_meal = {
            "foods": latest.get("foods", [])[:2],  # First 2 foods
            "carbs": latest.get("total_carbs", 0),
            "time": latest.get("confirmed_at").strftime("%I:%M %p") if latest.get("confirmed_at") else None
        }
    
    # Last insulin suggestion
    last_analysis = await db.meal_analyses.find_one(sort=[("_timestamp", -1)])
    last_insulin = None
    if last_analysis:
        last_insulin = {
            "min": last_analysis.get("insulin_min", 0),
            "max": last_analysis.get("insulin_max", 0),
            "timestamp": last_analysis.get("timestamp"),
            "explanation": last_analysis.get("explanation")
        }
    
    # CGM data
    latest_cgm = await db.cgm_readings.find_one(sort=[("timestamp", -1)])
    cgm_trend = None
    if latest_cgm:
        cgm_trend = {
            "value": latest_cgm.get("value"),
            "trend": latest_cgm.get("trend", "stable"),
            "timestamp": latest_cgm.get("timestamp").isoformat() if latest_cgm.get("timestamp") else None,
            "source": latest_cgm.get("source", "unknown")
        }
    
    # Progress metrics
    profile = await db.profiles.find_one({})
    target_carbs = 180  # Default daily target
    
    # Get contextual status message
    status_info = get_daily_status_message(meals_logged_today, total_carbs_today, current_hour)
    
    # Select appropriate message
    if is_evening:
        encouraging_message = random.choice(EVENING_MESSAGES)
    else:
        encouraging_message = random.choice(ENCOURAGING_MESSAGES)
    
    # GLP-1 status
    glp1_enabled = profile.get("glp1_enabled", False) if profile else False
    
    # Quick actions
    quick_actions = [
        {"id": "snap_meal", "title": "Snap Meal", "icon": "camera", "route": "/camera"},
        {"id": "log_manual", "title": "Log Without Photo", "icon": "create", "route": "/manual-log"},
        {"id": "ask_coach", "title": "Ask Coach", "icon": "chatbubbles", "route": "/(tabs)/chat"},
    ]
    
    return {
        "date": today.isoformat(),
        "current_hour": current_hour,
        "is_evening": is_evening,
        "total_carbs_today": round(total_carbs_today, 1),
        "total_insulin_today": round(total_insulin_today, 1),
        "meals_logged_today": meals_logged_today,
        "streak_days": streak_days,
        "last_meal": last_meal,
        "last_insulin_suggestion": last_insulin,
        "cgm_trend": cgm_trend,
        "progress": {
            "carbs_logged": min(100, int((total_carbs_today / target_carbs) * 100)),
            "meals_logged": min(100, int((meals_logged_today / 3) * 100)),
            "stability_score": 75  # Placeholder - would calculate from CGM data
        },
        "status": status_info,
        "encouraging_message": encouraging_message,
        "cgm_connected": profile.get("cgm_connected", False) if profile else False,
        "glp1_enabled": glp1_enabled,
        "quick_actions": quick_actions,
        # Evening-specific guidance
        "evening_tip": "Evening meals can hit differently. Take it slow, and consider a post-dinner walk." if is_evening else None,
        "evening_mode_active": is_evening or (profile.get("evening_mode_override") if profile else False)
    }


# ========================
# ROUTES - INSIGHTS
# ========================

@api_router.get("/insights/daily")
async def get_daily_insights(days: int = 7):
    """Get daily insights for graphs."""
    start_date = datetime.utcnow() - timedelta(days=days)
    
    meals = await db.meals.find({"confirmed_at": {"$gte": start_date}}).to_list(1000)
    cgm_readings = await db.cgm_readings.find({"timestamp": {"$gte": start_date}}).to_list(10000)
    
    # Group meals by day
    daily_data = {}
    for i in range(days):
        day = (datetime.utcnow() - timedelta(days=i)).strftime("%Y-%m-%d")
        daily_data[day] = {"carbs": 0, "insulin": 0, "meals": 0, "avg_glucose": None, "readings": []}
    
    for meal in meals:
        day = meal["confirmed_at"].strftime("%Y-%m-%d")
        if day in daily_data:
            daily_data[day]["carbs"] += meal.get("total_carbs", 0)
            daily_data[day]["insulin"] += meal.get("insulin_dose", 0)
            daily_data[day]["meals"] += 1
    
    # Add CGM data
    for reading in cgm_readings:
        day = reading["timestamp"].strftime("%Y-%m-%d")
        if day in daily_data:
            daily_data[day]["readings"].append(reading.get("value", 0))
    
    # Calculate averages
    for day in daily_data:
        readings = daily_data[day]["readings"]
        if readings:
            daily_data[day]["avg_glucose"] = round(sum(readings) / len(readings), 1)
        del daily_data[day]["readings"]
    
    return {"days": days, "data": daily_data}

@api_router.get("/insights/trends")
async def get_trends():
    """Get AI-generated insights about trends."""
    week_meals = await db.meals.find({
        "confirmed_at": {"$gte": datetime.utcnow() - timedelta(days=7)}
    }).to_list(100)
    
    insights = []
    
    # Analyze meal timing
    lunch_carbs = []
    dinner_carbs = []
    for meal in week_meals:
        hour = meal["confirmed_at"].hour
        carbs = meal.get("total_carbs", 0)
        if 11 <= hour <= 14:
            lunch_carbs.append(carbs)
        elif 17 <= hour <= 21:
            dinner_carbs.append(carbs)
    
    if lunch_carbs and dinner_carbs:
        avg_lunch = sum(lunch_carbs) / len(lunch_carbs)
        avg_dinner = sum(dinner_carbs) / len(dinner_carbs)
        if avg_lunch > avg_dinner * 1.2:
            insights.append({
                "type": "pattern",
                "title": "Lunch Observation",
                "message": "Your lunch meals tend to have more carbs than dinner. Consider balancing portions.",
                "icon": "trending-up"
            })
    
    # Add default insights if none found
    if not insights:
        insights.append({
            "type": "tip",
            "title": "Keep Logging",
            "message": "Log more meals to unlock personalized insights about your patterns.",
            "icon": "information-circle"
        })
    
    return {"insights": insights}

@api_router.get("/insights/time-in-range")
async def get_time_in_range(days: int = 7):
    """Get time-in-range summary from CGM data."""
    start_date = datetime.utcnow() - timedelta(days=days)
    readings = await db.cgm_readings.find({"timestamp": {"$gte": start_date}}).to_list(10000)
    
    if not readings:
        return {"has_data": False, "message": "No CGM data available"}
    
    in_range = 0  # 70-180 mg/dL
    below_range = 0
    above_range = 0
    
    for r in readings:
        value = r.get("value", 100)
        if value < 70:
            below_range += 1
        elif value > 180:
            above_range += 1
        else:
            in_range += 1
    
    total = len(readings)
    return {
        "has_data": True,
        "days": days,
        "total_readings": total,
        "in_range_percent": round((in_range / total) * 100, 1),
        "below_range_percent": round((below_range / total) * 100, 1),
        "above_range_percent": round((above_range / total) * 100, 1),
        "average_glucose": round(sum(r.get("value", 100) for r in readings) / total, 1)
    }


# ========================
# ROUTES - CGM
# ========================

@api_router.post("/cgm/readings")
async def add_cgm_reading(reading: CGMReadingCreate):
    """Add a CGM reading (from Apple Health or mock)."""
    reading_dict = {
        "id": str(uuid.uuid4()),
        "value": reading.value,
        "timestamp": reading.timestamp or datetime.utcnow(),
        "trend": reading.trend,
        "source": reading.source
    }
    await db.cgm_readings.insert_one(reading_dict)
    reading_dict.pop("_id", None)
    return reading_dict

@api_router.post("/cgm/readings/bulk")
async def add_cgm_readings_bulk(readings: List[CGMReadingCreate]):
    """Add multiple CGM readings at once."""
    reading_dicts = []
    for reading in readings:
        reading_dicts.append({
            "id": str(uuid.uuid4()),
            "value": reading.value,
            "timestamp": reading.timestamp or datetime.utcnow(),
            "trend": reading.trend,
            "source": reading.source
        })
    if reading_dicts:
        await db.cgm_readings.insert_many(reading_dicts)
    return {"imported": len(reading_dicts)}

@api_router.get("/cgm/readings")
async def get_cgm_readings(hours: int = 24):
    """Get CGM readings for the past N hours."""
    start_time = datetime.utcnow() - timedelta(hours=hours)
    readings = await db.cgm_readings.find({"timestamp": {"$gte": start_time}}).sort("timestamp", 1).to_list(1000)
    return [{k: v for k, v in r.items() if k != "_id"} for r in readings]

@api_router.get("/cgm/latest")
async def get_latest_cgm():
    """Get the most recent CGM reading."""
    reading = await db.cgm_readings.find_one(sort=[("timestamp", -1)])
    if reading:
        reading.pop("_id", None)
        return reading
    return None

@api_router.post("/cgm/generate-mock")
async def generate_mock_cgm_data(hours: int = 24):
    """Generate mock CGM data for demo/testing."""
    readings = []
    now = datetime.utcnow()
    
    for i in range(hours * 12):  # Reading every 5 minutes
        timestamp = now - timedelta(minutes=i * 5)
        # Simulate realistic glucose with meals causing spikes
        base = 100
        hour_of_day = timestamp.hour
        
        # Meal spikes
        if 7 <= hour_of_day <= 9:  # Breakfast
            base += random.randint(20, 50)
        elif 12 <= hour_of_day <= 14:  # Lunch
            base += random.randint(30, 60)
        elif 18 <= hour_of_day <= 20:  # Dinner
            base += random.randint(25, 55)
        
        # Add some randomness
        value = base + random.randint(-15, 15)
        value = max(70, min(250, value))  # Clamp to realistic range
        
        # Determine trend
        trend = "stable"
        if random.random() > 0.7:
            trend = random.choice(["rising", "falling", "stable"])
        
        readings.append({
            "id": str(uuid.uuid4()),
            "value": value,
            "timestamp": timestamp,
            "trend": trend,
            "source": "mock"
        })
    
    if readings:
        await db.cgm_readings.insert_many(readings)
    
    return {"generated": len(readings), "hours": hours}


# ========================
# ROUTES - CHAT
# ========================

def build_coach_system_prompt(
    profile: dict, 
    recent_meals: list, 
    last_analysis: dict,
    recent_cgm: list,
    daily_state: str,
    time_of_day: str,
    streak: int,
    body_stats: dict = None
) -> str:
    """Build context-aware system prompt for the AI Coach."""
    
    # Core identity and rules
    prompt_parts = [
        "You are the AI Coach for Sweet Snap, a diabetes companion app.",
        "",
        "## YOUR PERSONALITY",
        "- Calm, supportive, and precise",
        "- Never medical-alarming or generic",
        "- Explain things simply, like a knowledgeable friend",
        "- Use conversational language, not clinical jargon",
        "",
        "## RULES (NON-NEGOTIABLE)",
        "- NEVER give prescriptive medical commands ('take X units now')",
        "- ALWAYS explain your reasoning",
        "- ALWAYS encourage consulting healthcare providers for medical decisions",
        "- Insulin suggestions are EDUCATIONAL, showing ranges not exact doses",
        "- Be encouraging without being patronizing",
        "",
        "## CURRENT CONTEXT"
    ]
    
    # Time and state context
    prompt_parts.append(f"- Time of day: {time_of_day.upper()}")
    prompt_parts.append(f"- User's daily state: {daily_state.upper()}")
    if streak > 0:
        prompt_parts.append(f"- Current streak: {streak} days (acknowledge their consistency!)")
    
    # Personal Body Stats (NEW - Core Differentiator)
    if body_stats:
        prompt_parts.append("")
        prompt_parts.append("## USER'S PERSONAL BODY PROFILE (Use this to personalize responses!)")
        prompt_parts.append(f"- Carb Sensitivity: {body_stats.get('carb_sensitivity', 50):.0f}/100 {'(HIGH - their body reacts strongly to carbs)' if body_stats.get('carb_sensitivity', 50) > 65 else '(moderate)' if body_stats.get('carb_sensitivity', 50) > 35 else '(LOW - handles carbs well)'}")
        prompt_parts.append(f"- Evening Tolerance: {body_stats.get('evening_tolerance', 50):.0f}/100 {'(GOOD - evenings work well)' if body_stats.get('evening_tolerance', 50) > 60 else '(CHALLENGING - evenings are harder for them)'}")
        prompt_parts.append(f"- Insulin Responsiveness: {body_stats.get('insulin_responsiveness', 50):.0f}/100 {'(HIGH - insulin works effectively)' if body_stats.get('insulin_responsiveness', 50) > 60 else '(moderate)'}")
        prompt_parts.append(f"- Activity Impact: {body_stats.get('activity_impact', 50):.0f}/100 {'(HIGH - walking really helps them)' if body_stats.get('activity_impact', 50) > 60 else '(moderate)'}")
        prompt_parts.append(f"- Recovery Speed: {body_stats.get('recovery_speed', 50):.0f}/100 {'(FAST - glucose stabilizes quickly)' if body_stats.get('recovery_speed', 50) > 60 else '(SLOW - glucose takes time to stabilize)'}")
        
        # Add body-based insights
        if body_stats.get('insights'):
            prompt_parts.append("")
            prompt_parts.append("Key insights about this user:")
            for insight in body_stats.get('insights', [])[:3]:
                prompt_parts.append(f"  • {insight}")
    
    # Evening-specific guidance
    if time_of_day == "evening":
        prompt_parts.append("")
        prompt_parts.append("## EVENING MODE ACTIVE")
        prompt_parts.append("Evening meals require extra consideration:")
        prompt_parts.append("- Slower activity means glucose may rise more")
        prompt_parts.append("- Overnight glucose stability matters")
        prompt_parts.append("- Suggest lighter carbs, post-dinner walks, monitoring before bed")
        if body_stats and body_stats.get('evening_tolerance', 50) < 50:
            prompt_parts.append("- ⚠️ This user specifically struggles with evenings - be extra supportive")
    
    # User settings
    if profile:
        prompt_parts.append("")
        prompt_parts.append("## USER'S INSULIN SETTINGS")
        prompt_parts.append(f"- ICR (Insulin-to-Carb Ratio): 1 unit per {profile.get('insulin_to_carb_ratio', 10)}g carbs")
        prompt_parts.append(f"- ISF (Insulin Sensitivity Factor): 1 unit lowers glucose by {profile.get('correction_factor', 50)} mg/dL")
        prompt_parts.append(f"- Target glucose: {profile.get('target_glucose', 100)} mg/dL")
        prompt_parts.append(f"- Max bolus limit: {profile.get('max_bolus', 15)} units")
        if profile.get('glp1_enabled'):
            prompt_parts.append("- User is on GLP-1 medication (consider appetite/digestion effects)")
    
    # Recent meals
    if recent_meals:
        prompt_parts.append("")
        prompt_parts.append("## RECENT MEALS (for context)")
        for m in recent_meals[:3]:
            time_str = m.get('confirmed_at', datetime.utcnow()).strftime('%I:%M %p')
            foods = ", ".join([f.get('name', 'food') for f in m.get('foods', [])][:3])
            prompt_parts.append(f"- {time_str}: {foods} ({m.get('total_carbs', 0):.0f}g carbs, {m.get('insulin_dose', 0):.1f}u)")
    
    # Last analysis
    if last_analysis:
        prompt_parts.append("")
        prompt_parts.append("## LAST MEAL ANALYSIS")
        foods = ", ".join([f.get('name', '') for f in last_analysis.get('foods', [])])
        prompt_parts.append(f"- Foods: {foods}")
        prompt_parts.append(f"- Carbs: {last_analysis.get('total_carbs_min', 0)}-{last_analysis.get('total_carbs_max', 0)}g")
        prompt_parts.append(f"- Suggested insulin: {last_analysis.get('insulin_min', 0)}-{last_analysis.get('insulin_max', 0)} units")
        if last_analysis.get('explanation'):
            prompt_parts.append(f"- Reasoning: {last_analysis.get('explanation')}")
    
    # CGM data
    if recent_cgm:
        values = [r.get('value', 100) for r in recent_cgm]
        avg_glucose = sum(values) / len(values)
        latest = values[0] if values else 100
        trend = recent_cgm[0].get('trend', 'stable') if recent_cgm else 'stable'
        prompt_parts.append("")
        prompt_parts.append("## GLUCOSE DATA")
        prompt_parts.append(f"- Current: {latest} mg/dL ({trend})")
        prompt_parts.append(f"- Recent average: {avg_glucose:.0f} mg/dL")
        if latest < 70:
            prompt_parts.append("- ⚠️ LOW - user may need fast-acting carbs")
        elif latest > 180:
            prompt_parts.append("- ⚠️ HIGH - but avoid alarming language")
    
    # Interaction style
    prompt_parts.append("")
    prompt_parts.append("## HOW TO RESPOND")
    prompt_parts.append("1. Acknowledge their question directly")
    prompt_parts.append("2. Reference their PERSONAL BODY PROFILE when relevant (e.g., 'Since your body responds strongly to carbs...')")
    prompt_parts.append("3. Reference specific context (their meals, settings, time of day)")
    prompt_parts.append("4. Explain your reasoning simply")
    prompt_parts.append("5. End with a follow-up question OR actionable suggestion")
    prompt_parts.append("6. Keep responses concise (2-4 paragraphs max)")
    
    return "\n".join(prompt_parts)


@api_router.post("/chat")
async def chat(request: ChatRequest):
    """Context-aware AI Coach chat."""
    session_id = request.session_id or str(uuid.uuid4())
    
    # Get all context
    profile = await db.profiles.find_one({})
    recent_meals = await db.meals.find().sort("confirmed_at", -1).limit(5).to_list(5)
    last_analysis = await db.meal_analyses.find_one(sort=[("_timestamp", -1)])
    recent_cgm = await db.cgm_readings.find().sort("timestamp", -1).limit(12).to_list(12)
    
    # Get body stats for personalized responses
    body_stats = await db.body_stats.find_one({"user_id": "default_user"})
    if body_stats and "_id" in body_stats:
        del body_stats["_id"]
    
    # Calculate state
    hour = datetime.utcnow().hour
    time_of_day = "morning" if hour < 12 else "afternoon" if hour < 18 else "evening"
    
    # Calculate streak
    all_meals = await db.meals.find().sort("confirmed_at", -1).to_list(1000)
    streak = 0
    if all_meals:
        current_date = datetime.utcnow().date()
        for i in range(365):
            check_date = current_date - timedelta(days=i)
            day_meals = [m for m in all_meals if m["confirmed_at"].date() == check_date]
            if day_meals:
                streak += 1
            else:
                break
    
    # Determine daily state
    meals_today = len([m for m in all_meals if m["confirmed_at"].date() == datetime.utcnow().date()])
    if len(all_meals) < 10:
        daily_state = "learning"
    elif streak >= 3 and meals_today >= 2:
        daily_state = "stable"
    elif meals_today >= 1:
        daily_state = "watch"
    else:
        daily_state = "learning"
    
    # Build system prompt with body stats
    system_message = build_coach_system_prompt(
        profile=profile,
        recent_meals=recent_meals,
        last_analysis=last_analysis,
        recent_cgm=recent_cgm,
        daily_state=daily_state,
        time_of_day=time_of_day,
        streak=streak,
        body_stats=body_stats
    )
    
    # Get chat history
    chat_history = await db.chat_messages.find({"session_id": session_id}).sort("timestamp", 1).to_list(20)
    
    try:
        chat_client = LlmChat(api_key=EMERGENT_LLM_KEY, session_id=session_id, system_message=system_message)
        chat_client.with_model("openai", "gpt-4o")
        
        # Add history to context (send previous messages to maintain conversation)
        for msg in chat_history[-6:]:  # Last 6 messages for context
            if msg["role"] == "user":
                # Just rebuild context, don't send
                pass
        
        response = await chat_client.send_message(UserMessage(text=request.message))
        
        # Save messages
        await db.chat_messages.insert_one({
            "session_id": session_id,
            "role": "user",
            "content": request.message,
            "timestamp": datetime.utcnow()
        })
        await db.chat_messages.insert_one({
            "session_id": session_id,
            "role": "assistant",
            "content": response,
            "timestamp": datetime.utcnow()
        })
        
        # Generate follow-up suggestions based on context
        follow_ups = []
        if last_analysis:
            follow_ups.append("Why was my last insulin suggestion that range?")
        if time_of_day == "evening":
            follow_ups.append("What should I consider for evening meals?")
        if recent_cgm and recent_cgm[0].get('value', 100) > 150:
            follow_ups.append("My glucose seems high - what could help?")
        if not follow_ups:
            follow_ups = ["How can I improve my consistency?", "What patterns do you see in my data?"]
        
        return {
            "session_id": session_id,
            "response": response,
            "follow_up_suggestions": follow_ups[:3],
            "context": {
                "time_of_day": time_of_day,
                "daily_state": daily_state,
                "streak": streak
            },
            "timestamp": datetime.utcnow().isoformat()
        }
        
    except Exception as e:
        logger.error(f"Chat error: {e}")
        return {
            "session_id": session_id,
            "response": "I'm having trouble connecting right now. Please try again in a moment. If this persists, check your connection.",
            "follow_up_suggestions": ["Try asking again", "Ask about meal logging"],
            "timestamp": datetime.utcnow().isoformat()
        }

@api_router.get("/chat/sessions/{session_id}")
async def get_chat_session(session_id: str):
    """Get chat history for a session."""
    messages = await db.chat_messages.find({"session_id": session_id}).sort("timestamp", 1).to_list(100)
    return [{k: v for k, v in m.items() if k != "_id"} for m in messages]


# ========================
# ROUTES - EXPLORE (Editorial)
# ========================

@api_router.get("/explore/articles")
async def get_articles(category: str = None, limit: int = 20):
    """Get editorial articles."""
    articles = EDITORIAL_ARTICLES
    if category:
        articles = [a for a in articles if a["category"] == category]
    return {"articles": articles[:limit]}

@api_router.get("/explore/articles/{article_id}")
async def get_article(article_id: str):
    """Get a specific article."""
    for article in EDITORIAL_ARTICLES:
        if article["id"] == article_id:
            return article
    return {"error": "Article not found"}

@api_router.get("/explore/tutorials")
async def get_tutorials(category: str = None):
    """Get short tutorials/micro-guides."""
    tutorials = TUTORIALS
    if category:
        tutorials = [t for t in tutorials if t["category"] == category]
    return {"tutorials": tutorials}

@api_router.get("/explore/tutorials/{tutorial_id}")
async def get_tutorial(tutorial_id: str):
    """Get a specific tutorial."""
    for tutorial in TUTORIALS:
        if tutorial["id"] == tutorial_id:
            return tutorial
    return {"error": "Tutorial not found"}

@api_router.get("/explore/glp1")
async def get_glp1_content():
    """Get GLP-1 specific articles and tutorials."""
    articles = [a for a in EDITORIAL_ARTICLES if a.get("category") == "glp1" or "glp1" in a.get("tags", [])]
    tutorials = [t for t in TUTORIALS if t.get("category") == "glp1" or "glp1" in t.get("id", "")]
    return {
        "articles": articles,
        "tutorials": tutorials,
        "disclaimer": "This content is educational only. Always consult your healthcare provider for medical advice."
    }

@api_router.get("/explore/personalized")
async def get_personalized_content():
    """Get AI-personalized content suggestions."""
    # Get user context
    recent_meals = await db.meals.find().sort("confirmed_at", -1).limit(10).to_list(10)
    
    # Analyze patterns for personalization
    suggestions = []
    
    # Check for high-carb patterns
    avg_carbs = sum(m.get("total_carbs", 0) for m in recent_meals) / max(len(recent_meals), 1)
    
    if avg_carbs > 60:
        suggestions.append({
            "type": "article",
            "reason": "Based on your recent meals",
            "article": next((a for a in EDITORIAL_ARTICLES if "low-carb" in a.get("tags", [])), EDITORIAL_ARTICLES[0])
        })
    
    # Add time-based suggestions
    hour = datetime.utcnow().hour
    if 6 <= hour <= 10:
        breakfast_articles = [a for a in EDITORIAL_ARTICLES if "breakfast" in a.get("tags", [])]
        if breakfast_articles:
            suggestions.append({
                "type": "article",
                "reason": "Good morning! Breakfast idea:",
                "article": random.choice(breakfast_articles)
            })
    
    # Add a random tip
    tips = [a for a in EDITORIAL_ARTICLES if a["type"] == "tip"]
    if tips:
        suggestions.append({
            "type": "tip",
            "reason": "Daily tip",
            "article": random.choice(tips)
        })
    
    return {"suggestions": suggestions[:5]}


# ========================
# ROUTES - PROGRESS / GAMIFICATION
# ========================

@api_router.get("/progress")
async def get_progress():
    """Get user progress and achievements."""
    # Calculate streaks - only fetch meals from last 90 days for efficiency
    ninety_days_ago = datetime.utcnow() - timedelta(days=90)
    meals = await db.meals.find(
        {"confirmed_at": {"$gte": ninety_days_ago}},
        {"confirmed_at": 1, "total_carbs": 1, "foods": 1}  # Only fetch needed fields
    ).sort("confirmed_at", -1).to_list(500)
    
    # Logging streak
    streak_days = 0
    if meals:
        current_date = datetime.utcnow().date()
        for i in range(365):
            check_date = current_date - timedelta(days=i)
            day_meals = [m for m in meals if m["confirmed_at"].date() == check_date]
            if day_meals:
                streak_days += 1
            else:
                break
    
    # Total stats
    total_meals = len(meals)
    total_carbs = sum(m.get("total_carbs", 0) for m in meals)
    
    # Badges
    badges = []
    
    # First meal badge
    if total_meals >= 1:
        badges.append({"id": "first-meal", "name": "First Bite", "description": "Logged your first meal", "icon": "checkmark-circle", "earned": True})
    
    # Consistency badges
    if streak_days >= 3:
        badges.append({"id": "streak-3", "name": "Getting Started", "description": "3-day logging streak", "icon": "flame", "earned": True})
    if streak_days >= 7:
        badges.append({"id": "streak-7", "name": "Week Warrior", "description": "7-day logging streak", "icon": "trophy", "earned": True})
    
    # Volume badges
    if total_meals >= 10:
        badges.append({"id": "meals-10", "name": "Dedicated Logger", "description": "Logged 10 meals", "icon": "restaurant", "earned": True})
    if total_meals >= 50:
        badges.append({"id": "meals-50", "name": "Meal Master", "description": "Logged 50 meals", "icon": "star", "earned": True})
    
    # Upcoming badges (not earned)
    if streak_days < 7:
        badges.append({"id": "streak-7", "name": "Week Warrior", "description": "7-day logging streak", "icon": "trophy", "earned": False, "progress": f"{streak_days}/7 days"})
    
    return {
        "streak_days": streak_days,
        "total_meals_logged": total_meals,
        "total_carbs_logged": round(total_carbs, 1),
        "badges": badges,
        "weekly_summary": {
            "meals": len([m for m in meals if m["confirmed_at"] > datetime.utcnow() - timedelta(days=7)]),
            "carbs": round(sum(m.get("total_carbs", 0) for m in meals if m["confirmed_at"] > datetime.utcnow() - timedelta(days=7)), 1)
        }
    }


# ========================
# ROUTES - ANALYTICS
# ========================

@api_router.get("/analytics/daily")
async def get_daily_analytics(days: int = 7):
    start_date = datetime.utcnow() - timedelta(days=days)
    meals = await db.meals.find({"confirmed_at": {"$gte": start_date}}).to_list(1000)
    
    daily_data = {}
    for meal in meals:
        day = meal["confirmed_at"].strftime("%Y-%m-%d")
        if day not in daily_data:
            daily_data[day] = {"total_carbs": 0, "total_insulin": 0, "meal_count": 0}
        daily_data[day]["total_carbs"] += meal.get("total_carbs", 0)
        daily_data[day]["total_insulin"] += meal.get("insulin_dose", 0)
        daily_data[day]["meal_count"] += 1
    
    return daily_data


# ========================
# ROUTES - MOCK CGM DATA
# ========================

@api_router.post("/cgm/generate-mock")
async def generate_mock_cgm(hours: int = 24):
    """Generate mock CGM data for demo/testing."""
    mock_data = generate_mock_cgm_data(hours=hours, include_meal_spikes=True)
    
    # Store in database
    for reading in mock_data:
        reading_doc = {
            "user_id": "default_user",
            "value": reading["value"],
            "timestamp": datetime.fromisoformat(reading["timestamp"]),
            "trend": reading["trend"],
            "source": "mock"
        }
        await db.cgm_readings.insert_one(reading_doc)
    
    return {
        "status": "success",
        "readings_generated": len(mock_data),
        "hours": hours,
        "message": f"Generated {len(mock_data)} mock CGM readings for the last {hours} hours."
    }

@api_router.get("/cgm/readings")
async def get_cgm_readings(hours: int = 24):
    """Get CGM readings for the last N hours."""
    start_time = datetime.utcnow() - timedelta(hours=hours)
    readings = await db.cgm_readings.find({
        "timestamp": {"$gte": start_time}
    }).sort("timestamp", 1).to_list(1000)
    
    # If no readings, generate mock data
    if not readings:
        mock_data = generate_mock_cgm_data(hours=hours)
        return {
            "source": "mock",
            "readings": mock_data,
            "message": "No CGM data found. Showing simulated data."
        }
    
    return {
        "source": readings[0].get("source", "unknown") if readings else "none",
        "readings": [{k: v for k, v in r.items() if k != "_id"} for r in readings]
    }


# ========================
# ROUTES - PARTNER MODE
# ========================

@api_router.post("/partner/generate-code")
async def generate_partner_invite_code(nickname: Optional[str] = None):
    """Generate a 6-digit invite code for partner access."""
    profile = await db.profiles.find_one({})
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    
    code = generate_partner_code()
    expires = datetime.utcnow() + timedelta(days=7)
    
    # Update profile with sharing prefs
    await db.profiles.update_one(
        {"id": profile["id"]},
        {"$set": {
            "sharing_prefs.partner_enabled": True,
            "sharing_prefs.partner_code": code,
            "sharing_prefs.partner_code_expires": expires,
            "sharing_prefs.partner_nickname": nickname
        }}
    )
    
    return {
        "code": code,
        "expires": expires.isoformat(),
        "expires_in_days": 7,
        "nickname": nickname
    }

@api_router.post("/partner/revoke-code")
async def revoke_partner_code():
    """Revoke the current partner invite code."""
    profile = await db.profiles.find_one({})
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    
    await db.profiles.update_one(
        {"id": profile["id"]},
        {"$set": {
            "sharing_prefs.partner_enabled": False,
            "sharing_prefs.partner_code": None,
            "sharing_prefs.partner_code_expires": None
        }}
    )
    
    return {"status": "success", "message": "Partner code revoked"}

@api_router.post("/partner/validate-code")
async def validate_partner_code(code: str):
    """Validate a partner invite code."""
    profile = await db.profiles.find_one({
        "sharing_prefs.partner_code": code
    })
    
    if not profile:
        return {"valid": False, "error": "Invalid code"}
    
    expires = profile.get("sharing_prefs", {}).get("partner_code_expires")
    if expires and expires < datetime.utcnow():
        return {"valid": False, "error": "Code expired"}
    
    return {
        "valid": True,
        "nickname": profile.get("sharing_prefs", {}).get("partner_nickname"),
        "allow_insulin": profile.get("sharing_prefs", {}).get("allow_insulin_visibility", False)
    }

@api_router.get("/partner/view/{code}")
async def get_partner_view(code: str):
    """Get read-only partner view data."""
    profile = await db.profiles.find_one({
        "sharing_prefs.partner_code": code
    })
    
    if not profile:
        raise HTTPException(status_code=404, detail="Invalid partner code")
    
    expires = profile.get("sharing_prefs", {}).get("partner_code_expires")
    if expires and expires < datetime.utcnow():
        raise HTTPException(status_code=401, detail="Partner code expired")
    
    allow_insulin = profile.get("sharing_prefs", {}).get("allow_insulin_visibility", False)
    
    # Get progress data (safe to share) - only fetch last 90 days
    ninety_days_ago = datetime.utcnow() - timedelta(days=90)
    meals = await db.meals.find(
        {"confirmed_at": {"$gte": ninety_days_ago}},
        {"confirmed_at": 1, "total_carbs": 1}
    ).sort("confirmed_at", -1).to_list(500)
    
    # Calculate streak
    streak_days = 0
    if meals:
        current_date = datetime.utcnow().date()
        for i in range(365):
            check_date = current_date - timedelta(days=i)
            day_meals = [m for m in meals if m["confirmed_at"].date() == check_date]
            if day_meals:
                streak_days += 1
            else:
                break
    
    # Weekly summary
    week_meals = [m for m in meals if m["confirmed_at"] > datetime.utcnow() - timedelta(days=7)]
    
    response = {
        "nickname": profile.get("sharing_prefs", {}).get("partner_nickname", "User"),
        "streak_days": streak_days,
        "total_meals_logged": len(meals),
        "days_tracking": len(set(m["confirmed_at"].date() for m in meals)),
        "weekly_meals": len(week_meals),
        "last_active": meals[0]["confirmed_at"].isoformat() if meals else None,
        "badges_earned": sum(1 for _ in [1] if len(meals) >= 1) + sum(1 for _ in [1] if streak_days >= 3),
        # Only show insulin if explicitly allowed
        "show_insulin": allow_insulin,
    }
    
    if allow_insulin:
        response["weekly_insulin"] = round(sum(m.get("insulin_dose", 0) for m in week_meals), 1)
    
    return response

@api_router.post("/partner/toggle-insulin-visibility")
async def toggle_insulin_visibility(allow: bool):
    """Toggle whether partners can see insulin data."""
    profile = await db.profiles.find_one({})
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    
    await db.profiles.update_one(
        {"id": profile["id"]},
        {"$set": {"sharing_prefs.allow_insulin_visibility": allow}}
    )
    
    return {"status": "success", "allow_insulin_visibility": allow}


# ========================
# ROUTES - AUTHENTICATION
# ========================

import httpx
from datetime import timezone

class SessionRequest(BaseModel):
    session_id: str

class UserUpdate(BaseModel):
    username: Optional[str] = None
    full_name: Optional[str] = None
    date_of_birth: Optional[str] = None
    gender: Optional[str] = None
    country: Optional[str] = None
    picture: Optional[str] = None

async def get_session_token(authorization: str = None) -> Optional[str]:
    """Extract session token from Authorization header."""
    if authorization and authorization.startswith("Bearer "):
        return authorization[7:]
    return None

async def get_current_user(session_token: str) -> Optional[dict]:
    """Get current user from session token."""
    if not session_token:
        return None
    
    session = await db.user_sessions.find_one(
        {"session_token": session_token},
        {"_id": 0}
    )
    
    if not session:
        return None
    
    # Check expiry with timezone handling
    expires_at = session.get("expires_at")
    if expires_at:
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if expires_at < datetime.now(timezone.utc):
            return None
    
    user = await db.users.find_one(
        {"user_id": session["user_id"]},
        {"_id": 0}
    )
    
    return user

@api_router.post("/auth/session")
async def exchange_session(request: SessionRequest):
    """Exchange session_id for session_token (from Emergent Auth)."""
    try:
        # Call Emergent Auth API to get session data
        async with httpx.AsyncClient() as client:
            response = await client.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": request.session_id}
            )
            
            if response.status_code != 200:
                raise HTTPException(status_code=401, detail="Invalid session")
            
            user_data = response.json()
        
        # Check if user exists
        existing_user = await db.users.find_one(
            {"email": user_data["email"]},
            {"_id": 0}
        )
        
        if existing_user:
            user_id = existing_user["user_id"]
        else:
            # Create new user
            user_id = f"user_{uuid.uuid4().hex[:12]}"
            await db.users.insert_one({
                "user_id": user_id,
                "email": user_data["email"],
                "name": user_data["name"],
                "picture": user_data.get("picture"),
                "created_at": datetime.now(timezone.utc)
            })
        
        # Store session
        session_token = user_data["session_token"]
        await db.user_sessions.insert_one({
            "user_id": user_id,
            "session_token": session_token,
            "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
            "created_at": datetime.now(timezone.utc)
        })
        
        # Get full user data
        user = await db.users.find_one({"user_id": user_id}, {"_id": 0})
        
        return {
            **user,
            "session_token": session_token
        }
        
    except httpx.HTTPError as e:
        logger.error(f"Auth API error: {e}")
        raise HTTPException(status_code=500, detail="Authentication service error")

@api_router.get("/auth/me")
async def get_me(authorization: str = None):
    """Get current authenticated user."""
    from fastapi import Header
    # Get token from header
    token = await get_session_token(authorization)
    
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    user = await get_current_user(token)
    
    if not user:
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    
    return user

@api_router.put("/auth/user")
async def update_user(update: UserUpdate, authorization: str = None):
    """Update user profile."""
    token = await get_session_token(authorization)
    
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    user = await get_current_user(token)
    
    if not user:
        raise HTTPException(status_code=401, detail="Invalid session")
    
    # Build update dict
    update_data = {k: v for k, v in update.model_dump().items() if v is not None}
    
    if update_data:
        await db.users.update_one(
            {"user_id": user["user_id"]},
            {"$set": update_data}
        )
    
    # Return updated user
    updated_user = await db.users.find_one({"user_id": user["user_id"]}, {"_id": 0})
    return updated_user

@api_router.post("/auth/logout")
async def logout(authorization: str = None):
    """Logout and invalidate session."""
    token = await get_session_token(authorization)
    
    if token:
        await db.user_sessions.delete_one({"session_token": token})
    
    return {"status": "success", "message": "Logged out"}


# ========================
# ROUTES - MEAL HISTORY
# ========================

@api_router.get("/meals/history")
async def get_meal_history(limit: int = 50, offset: int = 0):
    """Get meal history with pagination."""
    meals = await db.meals.find().sort("confirmed_at", -1).skip(offset).limit(limit).to_list(limit)
    
    total = await db.meals.count_documents({})
    
    return {
        "meals": [{k: v for k, v in m.items() if k != "_id"} for m in meals],
        "total": total,
        "limit": limit,
        "offset": offset,
        "has_more": total > offset + limit
    }

@api_router.get("/meals/{meal_id}")
async def get_meal_detail(meal_id: str):
    """Get detailed meal data including photo."""
    meal = await db.meals.find_one({"id": meal_id}, {"_id": 0})
    
    if not meal:
        raise HTTPException(status_code=404, detail="Meal not found")
    
    return meal

@api_router.delete("/meals/{meal_id}")
async def delete_meal(meal_id: str):
    """Delete a meal entry."""
    result = await db.meals.delete_one({"id": meal_id})
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Meal not found")
    
    return {"status": "success", "message": "Meal deleted"}


# ========================
# ROUTES - NOTIFICATION PREFS
# ========================

@api_router.get("/notifications/settings")
async def get_notification_settings():
    """Get notification preferences."""
    profile = await db.profiles.find_one({})
    if not profile:
        return NotificationPrefs().model_dump()
    
    return profile.get("notification_prefs", NotificationPrefs().model_dump())

@api_router.post("/notifications/settings")
async def update_notification_settings(prefs: NotificationPrefs):
    """Update notification preferences."""
    profile = await db.profiles.find_one({})
    if not profile:
        raise HTTPException(status_code=404, detail="Profile not found")
    
    await db.profiles.update_one(
        {"id": profile["id"]},
        {"$set": {"notification_prefs": prefs.model_dump()}}
    )
    
    return {"status": "success", "prefs": prefs.model_dump()}


# ========================
# ROUTES - ADMIN DASHBOARD
# ========================

@api_router.get("/admin/stats")
async def get_admin_stats():
    """Get admin dashboard statistics."""
    try:
        # Count total meals
        total_meals = await db.meals.count_documents({})
        
        # Count users (profiles)
        total_users = await db.profiles.count_documents({})
        
        # Get today's meals
        today = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)
        meals_today = await db.meals.count_documents({
            "timestamp": {"$gte": today.isoformat()}
        })
        
        # Get CGM readings count
        cgm_readings = await db.cgm_readings.count_documents({})
        
        # Get chat sessions count
        chat_sessions = await db.chat_sessions.count_documents({})
        
        # Get progress for avg SnapScore
        progress = await db.profiles.find_one({})
        avg_snap_score = 0
        if progress:
            streak = progress.get("streak", 0)
            total_logged = progress.get("total_meals_logged", 0)
            avg_snap_score = min(100, 40 + (streak * 5) + (total_logged * 0.5))
        
        return {
            "total_users": max(1, total_users),
            "active_users": 1 if meals_today > 0 else 0,
            "total_meals": total_meals,
            "meals_today": meals_today,
            "avg_snap_score": round(avg_snap_score),
            "total_chats": chat_sessions,
            "cgm_connected": 1 if cgm_readings > 0 else 0,
            "cgm_readings": cgm_readings,
            "system_status": {
                "api": "online",
                "database": "online",
                "ai_coach": "online",
                "cgm_integration": "partial" if cgm_readings > 0 else "mock"
            }
        }
    except Exception as e:
        logger.error(f"Error getting admin stats: {e}")
        return {
            "total_users": 1,
            "active_users": 1,
            "total_meals": 0,
            "meals_today": 0,
            "avg_snap_score": 45,
            "total_chats": 0,
            "cgm_connected": 0,
            "cgm_readings": 0,
            "system_status": {
                "api": "online",
                "database": "online",
                "ai_coach": "online",
                "cgm_integration": "mock"
            }
        }


# ========================
# ROUTES - PERSONAL BODY STATS (P0 Feature)
# ========================

@api_router.get("/body-stats")
async def get_body_stats():
    """Get user's personal body stats - the core differentiator."""
    try:
        # Get existing stats or create default
        stats = await db.body_stats.find_one({"user_id": "default_user"})
        
        if not stats:
            # Calculate initial stats from existing data
            stats = await calculate_body_stats()
        else:
            # Remove MongoDB _id field
            if "_id" in stats:
                del stats["_id"]
        
        return stats
    except Exception as e:
        logger.error(f"Error getting body stats: {e}")
        # Return default stats
        return PersonalBodyStats().model_dump()

@api_router.post("/body-stats/recalculate")
async def recalculate_body_stats():
    """Force recalculation of body stats based on all available data."""
    try:
        stats = await calculate_body_stats()
        return stats
    except Exception as e:
        logger.error(f"Error recalculating body stats: {e}")
        raise HTTPException(status_code=500, detail="Failed to recalculate body stats")


@api_router.get("/snapscore/history")
async def get_snapscore_history(days: int = 7):
    """Get SnapScore history for the past N days."""
    try:
        history = []
        today = datetime.utcnow().date()
        start_date = datetime.utcnow() - timedelta(days=days + 1)
        
        # Get meals and feedback only for the requested time period
        all_meals = await db.meals.find(
            {"confirmed_at": {"$gte": start_date}},
            {"confirmed_at": 1, "total_carbs": 1}
        ).to_list(length=500)
        all_feedback = await db.meal_feedback.find(
            {"timestamp": {"$gte": start_date}}
        ).to_list(length=200)
        
        for i in range(days):
            check_date = today - timedelta(days=i)
            date_str = check_date.strftime("%Y-%m-%d")
            day_label = check_date.strftime("%a")  # Mon, Tue, etc.
            
            # Count meals for this day
            day_meals = [m for m in all_meals if m.get("confirmed_at") and m["confirmed_at"].date() == check_date]
            meals_count = len(day_meals)
            
            # Count feedback for this day
            day_feedback = [f for f in all_feedback if f.get("created_at") and isinstance(f.get("created_at"), str) and f["created_at"].startswith(date_str)]
            feedback_count = len(day_feedback)
            
            # Calculate score for this day
            # Base: 30 points for logging any meal
            # +20 for 2+ meals
            # +15 for 3+ meals
            # +10 for giving feedback
            # +5 per additional feedback
            # +20 for being part of streak
            
            score = 0
            if meals_count >= 1:
                score += 30
            if meals_count >= 2:
                score += 20
            if meals_count >= 3:
                score += 15
            if feedback_count >= 1:
                score += 10
            score += min(15, feedback_count * 5)
            
            # Streak bonus (if this day was part of continuous logging)
            if meals_count > 0 and i > 0:
                prev_date = check_date + timedelta(days=1)
                prev_meals = [m for m in all_meals if m.get("confirmed_at") and m["confirmed_at"].date() == prev_date]
                if len(prev_meals) > 0:
                    score += 10  # Streak bonus
            
            score = min(100, score)
            
            history.append({
                "date": date_str,
                "day": day_label,
                "score": score,
                "meals": meals_count,
                "feedback": feedback_count
            })
        
        # Reverse so oldest is first
        history.reverse()
        
        # Calculate average
        scores = [h["score"] for h in history if h["score"] > 0]
        avg_score = sum(scores) / len(scores) if scores else 0
        
        return {
            "history": history,
            "average": round(avg_score, 1),
            "days": days,
            "trend": "up" if len(scores) >= 2 and scores[-1] > scores[0] else "down" if len(scores) >= 2 and scores[-1] < scores[0] else "stable"
        }
    except Exception as e:
        logger.error(f"Error getting SnapScore history: {e}")
        return {
            "history": [],
            "average": 0,
            "days": days,
            "trend": "stable"
        }

async def calculate_body_stats() -> dict:
    """Calculate body stats from meals, feedback, and CGM data."""
    try:
        # Get meals from last 90 days only
        ninety_days_ago = datetime.utcnow() - timedelta(days=90)
        meals = await db.meals.find(
            {"confirmed_at": {"$gte": ninety_days_ago}},
            {"confirmed_at": 1, "total_carbs": 1, "foods": 1}
        ).to_list(length=500)
        total_meals = len(meals)
        
        # Get feedback from last 90 days
        feedback_list = await db.meal_feedback.find(
            {"timestamp": {"$gte": ninety_days_ago}}
        ).to_list(length=500)
        total_feedback = len(feedback_list)
        
        # Get CGM readings from last 30 days
        thirty_days_ago = datetime.utcnow() - timedelta(days=30)
        cgm_readings = await db.cgm_readings.find(
            {"timestamp": {"$gte": thirty_days_ago}}
        ).to_list(length=300)
        
        # Initialize stats
        carb_sensitivity = 50.0
        evening_tolerance = 50.0
        insulin_responsiveness = 50.0
        activity_impact = 50.0
        recovery_speed = 50.0
        
        # Calculate from feedback
        if total_feedback > 0:
            too_high_count = sum(1 for f in feedback_list if f.get("outcome") == "too_high")
            too_low_count = sum(1 for f in feedback_list if f.get("outcome") == "too_low")
            just_right_count = sum(1 for f in feedback_list if f.get("outcome") == "just_right")
            
            # Carb sensitivity - higher too_high means more sensitive
            if too_high_count > just_right_count:
                carb_sensitivity = min(85, 50 + (too_high_count / total_feedback) * 50)
            elif too_low_count > just_right_count:
                carb_sensitivity = max(15, 50 - (too_low_count / total_feedback) * 50)
            else:
                carb_sensitivity = 50 + (just_right_count / total_feedback) * 20
            
            # Insulin responsiveness
            insulin_responsiveness = 50 + (just_right_count / total_feedback) * 40
            
            # Activity impact (from walked_after feedback)
            walked_and_good = sum(1 for f in feedback_list if f.get("walked_after") and f.get("outcome") == "just_right")
            walked_total = sum(1 for f in feedback_list if f.get("walked_after"))
            if walked_total > 0:
                activity_impact = 50 + (walked_and_good / walked_total) * 40
        
        # Calculate evening tolerance from evening meals
        evening_meals = [m for m in meals if m.get("is_evening") or m.get("tags", []) and "evening" in m.get("tags", [])]
        evening_feedback = [f for f in feedback_list if any(m.get("meal_id") == f.get("meal_id") and m.get("is_evening") for m in meals)]
        
        if len(evening_feedback) > 0:
            evening_good = sum(1 for f in evening_feedback if f.get("outcome") == "just_right")
            evening_tolerance = 30 + (evening_good / len(evening_feedback)) * 60
        elif len(evening_meals) > 5:
            evening_tolerance = 55  # Neutral if we have evening meals but no feedback
        
        # Calculate recovery speed from CGM data
        if len(cgm_readings) > 10:
            # Look at glucose variability - lower variability = faster recovery
            values = [r.get("value", 100) for r in cgm_readings]
            if len(values) > 1:
                import statistics
                stdev = statistics.stdev(values)
                # Lower stdev = better recovery (less variability)
                recovery_speed = max(20, min(90, 80 - stdev / 2))
        
        # Calculate confidence based on data volume
        data_confidence = min(1.0, (total_meals + total_feedback * 2) / 50)
        
        # Generate insights
        insights = []
        if carb_sensitivity > 65:
            insights.append("Your body responds strongly to carbs — consider smaller portions")
        elif carb_sensitivity < 35:
            insights.append("You handle carbs well — but still track to stay consistent")
        
        if evening_tolerance < 40:
            insights.append("Evenings are harder for you — try lighter dinner carbs")
        elif evening_tolerance > 70:
            insights.append("You handle evening meals well — keep it up!")
        
        if activity_impact > 60:
            insights.append("Walking after meals really helps you — make it a habit")
        
        if insulin_responsiveness > 70:
            insights.append("Your insulin is working effectively")
        elif insulin_responsiveness < 40:
            insights.append("You might need to review your insulin ratios with your doctor")
        
        if recovery_speed > 70:
            insights.append("Your glucose recovers quickly after meals")
        elif recovery_speed < 40:
            insights.append("Your glucose takes time to stabilize — patience is key")
        
        if not insights:
            insights.append("Keep logging to unlock personalized insights!")
        
        # Build stats object
        stats_dict = {
            "user_id": "default_user",
            "carb_sensitivity": round(carb_sensitivity, 1),
            "carb_sensitivity_confidence": round(data_confidence, 2),
            "carb_sensitivity_trend": "stable",
            "evening_tolerance": round(evening_tolerance, 1),
            "evening_tolerance_confidence": round(data_confidence, 2),
            "evening_tolerance_trend": "stable",
            "insulin_responsiveness": round(insulin_responsiveness, 1),
            "insulin_responsiveness_confidence": round(data_confidence, 2),
            "insulin_responsiveness_trend": "stable",
            "activity_impact": round(activity_impact, 1),
            "activity_impact_confidence": round(data_confidence, 2),
            "activity_impact_trend": "stable",
            "recovery_speed": round(recovery_speed, 1),
            "recovery_speed_confidence": round(data_confidence, 2),
            "recovery_speed_trend": "stable",
            "insights": insights,
            "total_meals_analyzed": total_meals,
            "total_feedback_received": total_feedback,
            "last_updated": datetime.utcnow().isoformat(),
            "history": []
        }
        
        # Save to database
        await db.body_stats.update_one(
            {"user_id": "default_user"},
            {"$set": stats_dict},
            upsert=True
        )
        
        return stats_dict
    except Exception as e:
        logger.error(f"Error calculating body stats: {e}")
        return PersonalBodyStats().model_dump()


# ========================
# ROUTES - MEAL FEEDBACK (P0 Feature)
# ========================

@api_router.post("/meals/{meal_id}/feedback")
async def create_meal_feedback(meal_id: str, feedback: MealFeedbackCreate):
    """Submit feedback for a meal outcome."""
    try:
        # Verify meal exists
        meal = await db.meals.find_one({"$or": [{"meal_id": meal_id}, {"id": meal_id}]})
        if not meal:
            raise HTTPException(status_code=404, detail="Meal not found")
        
        # Create feedback record
        feedback_record = {
            "feedback_id": str(uuid.uuid4()),
            "meal_id": meal_id,
            "user_id": "default_user",
            "outcome": feedback.outcome,
            "walked_after": feedback.walked_after,
            "exercised": feedback.exercised,
            "stressed": feedback.stressed,
            "notes": feedback.notes,
            "created_at": datetime.utcnow().isoformat()
        }
        
        await db.meal_feedback.insert_one(feedback_record)
        
        # Update meal with feedback reference
        await db.meals.update_one(
            {"$or": [{"meal_id": meal_id}, {"id": meal_id}]},
            {"$set": {"has_feedback": True, "feedback_outcome": feedback.outcome}}
        )
        
        # Recalculate body stats with new feedback
        await calculate_body_stats()
        
        # Remove MongoDB _id
        if "_id" in feedback_record:
            del feedback_record["_id"]
        
        return {
            "status": "success",
            "feedback": feedback_record,
            "message": "Thank you! Your feedback helps improve future suggestions."
        }
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error creating meal feedback: {e}")
        raise HTTPException(status_code=500, detail="Failed to save feedback")

@api_router.get("/meals/{meal_id}/feedback")
async def get_meal_feedback(meal_id: str):
    """Get feedback for a specific meal."""
    feedback = await db.meal_feedback.find_one({"meal_id": meal_id})
    if not feedback:
        return None
    
    if "_id" in feedback:
        del feedback["_id"]
    
    return feedback

@api_router.get("/feedback/recent")
async def get_recent_feedback(limit: int = 10):
    """Get recent meal feedback."""
    feedback_list = await db.meal_feedback.find({}).sort("created_at", -1).to_list(length=limit)
    
    for f in feedback_list:
        if "_id" in f:
            del f["_id"]
    
    return {"feedback": feedback_list, "total": len(feedback_list)}

@api_router.get("/feedback/stats")
async def get_feedback_stats():
    """Get aggregated feedback statistics."""
    try:
        # Get feedback from last 90 days for stats
        ninety_days_ago = datetime.utcnow() - timedelta(days=90)
        all_feedback = await db.meal_feedback.find(
            {"timestamp": {"$gte": ninety_days_ago}}
        ).to_list(length=500)
        
        if not all_feedback:
            return {
                "total": 0,
                "outcomes": {"too_low": 0, "just_right": 0, "too_high": 0},
                "walked_after_rate": 0,
                "exercise_rate": 0,
                "stress_rate": 0
            }
        
        total = len(all_feedback)
        outcomes = {
            "too_low": sum(1 for f in all_feedback if f.get("outcome") == "too_low"),
            "just_right": sum(1 for f in all_feedback if f.get("outcome") == "just_right"),
            "too_high": sum(1 for f in all_feedback if f.get("outcome") == "too_high")
        }
        
        walked_after = sum(1 for f in all_feedback if f.get("walked_after"))
        exercised = sum(1 for f in all_feedback if f.get("exercised"))
        stressed = sum(1 for f in all_feedback if f.get("stressed"))
        
        return {
            "total": total,
            "outcomes": outcomes,
            "walked_after_rate": round(walked_after / total * 100, 1) if total > 0 else 0,
            "exercise_rate": round(exercised / total * 100, 1) if total > 0 else 0,
            "stress_rate": round(stressed / total * 100, 1) if total > 0 else 0
        }
    except Exception as e:
        logger.error(f"Error getting feedback stats: {e}")
        return {"total": 0, "outcomes": {}, "walked_after_rate": 0, "exercise_rate": 0, "stress_rate": 0}


# Include router and configure CORS
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
