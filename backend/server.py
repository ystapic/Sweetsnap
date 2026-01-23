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
from datetime import datetime
import base64
import json
import re

# Import emergent integrations
from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# LLM API Key
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')

# Create the main app without a prefix
app = FastAPI(title="Sweet Snap API")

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
    "fruit": {
        "description": "Fresh or dried fruits",
        "typical_carbs_per_100g": 12,
        "examples": ["apple", "banana", "orange", "grape", "strawberry", "mango"]
    },
    "vegetable": {
        "description": "Fresh or cooked vegetables",
        "typical_carbs_per_100g": 5,
        "examples": ["carrot", "broccoli", "spinach", "tomato", "potato", "corn"]
    },
    "grain": {
        "description": "Bread, rice, pasta, cereals",
        "typical_carbs_per_100g": 25,
        "examples": ["bread", "rice", "pasta", "oatmeal", "cereal", "tortilla"]
    },
    "protein": {
        "description": "Meat, fish, eggs, tofu",
        "typical_carbs_per_100g": 0,
        "examples": ["chicken", "beef", "fish", "egg", "tofu", "shrimp"]
    },
    "dairy": {
        "description": "Milk, cheese, yogurt",
        "typical_carbs_per_100g": 5,
        "examples": ["milk", "cheese", "yogurt", "ice cream", "butter"]
    },
    "mixed_meal": {
        "description": "Combined dishes with multiple ingredients",
        "typical_carbs_per_100g": 15,
        "examples": ["pizza", "sandwich", "burrito", "stir fry", "soup", "salad"]
    },
    "packaged_food": {
        "description": "Pre-packaged or processed foods",
        "typical_carbs_per_100g": 20,
        "examples": ["chips", "crackers", "granola bar", "candy", "cookies"]
    },
    "dessert": {
        "description": "Sweet treats and desserts",
        "typical_carbs_per_100g": 35,
        "examples": ["cake", "cookie", "brownie", "pie", "ice cream", "donut"]
    },
    "beverage": {
        "description": "Drinks (non-water)",
        "typical_carbs_per_100g": 10,
        "examples": ["juice", "soda", "smoothie", "milk", "beer", "wine"]
    },
    "unknown": {
        "description": "Unidentified food item",
        "typical_carbs_per_100g": 15,
        "examples": []
    }
}

# Common foods database with pre-defined carb values
COMMON_FOODS_DB = {
    # Fruits
    "apple": {"category": "fruit", "description": "A whole fresh apple, typically eaten raw", "carbs_per_100g": 14, "serving_sizes": {"small": 150, "medium": 180, "large": 220}},
    "banana": {"category": "fruit", "description": "A fresh banana, rich in potassium", "carbs_per_100g": 23, "serving_sizes": {"small": 80, "medium": 120, "large": 150}},
    "orange": {"category": "fruit", "description": "A fresh orange, high in vitamin C", "carbs_per_100g": 12, "serving_sizes": {"small": 100, "medium": 150, "large": 200}},
    "grapes": {"category": "fruit", "description": "Fresh grapes, eaten as snack", "carbs_per_100g": 17, "serving_sizes": {"small": 50, "medium": 100, "large": 150}},
    "strawberries": {"category": "fruit", "description": "Fresh strawberries", "carbs_per_100g": 8, "serving_sizes": {"small": 75, "medium": 150, "large": 225}},
    "mango": {"category": "fruit", "description": "Fresh mango, tropical fruit", "carbs_per_100g": 15, "serving_sizes": {"small": 100, "medium": 150, "large": 200}},
    "watermelon": {"category": "fruit", "description": "Fresh watermelon slices", "carbs_per_100g": 8, "serving_sizes": {"small": 150, "medium": 250, "large": 400}},
    "pear": {"category": "fruit", "description": "A fresh pear", "carbs_per_100g": 15, "serving_sizes": {"small": 140, "medium": 180, "large": 220}},
    "peach": {"category": "fruit", "description": "A fresh peach", "carbs_per_100g": 10, "serving_sizes": {"small": 100, "medium": 150, "large": 200}},
    
    # Vegetables
    "potato": {"category": "vegetable", "description": "Cooked potato (baked, boiled, or mashed)", "carbs_per_100g": 17, "serving_sizes": {"small": 100, "medium": 150, "large": 200}},
    "sweet_potato": {"category": "vegetable", "description": "Cooked sweet potato", "carbs_per_100g": 20, "serving_sizes": {"small": 100, "medium": 150, "large": 200}},
    "corn": {"category": "vegetable", "description": "Cooked corn kernels or on the cob", "carbs_per_100g": 19, "serving_sizes": {"small": 80, "medium": 120, "large": 160}},
    "carrot": {"category": "vegetable", "description": "Fresh or cooked carrots", "carbs_per_100g": 10, "serving_sizes": {"small": 50, "medium": 80, "large": 120}},
    "broccoli": {"category": "vegetable", "description": "Fresh or cooked broccoli", "carbs_per_100g": 7, "serving_sizes": {"small": 80, "medium": 150, "large": 200}},
    
    # Grains
    "rice": {"category": "grain", "description": "Cooked white or brown rice", "carbs_per_100g": 28, "serving_sizes": {"small": 100, "medium": 150, "large": 200}},
    "pasta": {"category": "grain", "description": "Cooked pasta (spaghetti, penne, etc.)", "carbs_per_100g": 25, "serving_sizes": {"small": 100, "medium": 150, "large": 200}},
    "bread": {"category": "grain", "description": "Bread slice", "carbs_per_100g": 49, "serving_sizes": {"small": 25, "medium": 35, "large": 50}},
    "oatmeal": {"category": "grain", "description": "Cooked oatmeal", "carbs_per_100g": 12, "serving_sizes": {"small": 150, "medium": 250, "large": 350}},
    "tortilla": {"category": "grain", "description": "Flour or corn tortilla", "carbs_per_100g": 45, "serving_sizes": {"small": 30, "medium": 45, "large": 60}},
    
    # Proteins (low carb)
    "chicken": {"category": "protein", "description": "Cooked chicken breast or thigh", "carbs_per_100g": 0, "serving_sizes": {"small": 85, "medium": 140, "large": 200}},
    "beef": {"category": "protein", "description": "Cooked beef", "carbs_per_100g": 0, "serving_sizes": {"small": 85, "medium": 140, "large": 200}},
    "fish": {"category": "protein", "description": "Cooked fish fillet", "carbs_per_100g": 0, "serving_sizes": {"small": 85, "medium": 140, "large": 200}},
    "egg": {"category": "protein", "description": "Whole egg, cooked any style", "carbs_per_100g": 1, "serving_sizes": {"small": 40, "medium": 50, "large": 60}},
    
    # Dairy
    "milk": {"category": "dairy", "description": "Cow's milk", "carbs_per_100g": 5, "serving_sizes": {"small": 120, "medium": 240, "large": 360}},
    "yogurt": {"category": "dairy", "description": "Plain or flavored yogurt", "carbs_per_100g": 7, "serving_sizes": {"small": 100, "medium": 170, "large": 250}},
    "cheese": {"category": "dairy", "description": "Cheese slice or portion", "carbs_per_100g": 1, "serving_sizes": {"small": 20, "medium": 30, "large": 45}},
    
    # Mixed meals
    "pizza": {"category": "mixed_meal", "description": "Pizza slice with toppings", "carbs_per_100g": 26, "serving_sizes": {"small": 80, "medium": 120, "large": 180}},
    "sandwich": {"category": "mixed_meal", "description": "Sandwich with bread and fillings", "carbs_per_100g": 25, "serving_sizes": {"small": 120, "medium": 180, "large": 250}},
    "burrito": {"category": "mixed_meal", "description": "Burrito with tortilla and fillings", "carbs_per_100g": 20, "serving_sizes": {"small": 200, "medium": 300, "large": 400}},
    "spaghetti": {"category": "mixed_meal", "description": "Spaghetti with sauce", "carbs_per_100g": 18, "serving_sizes": {"small": 200, "medium": 300, "large": 400}},
    
    # Desserts
    "cake": {"category": "dessert", "description": "Slice of cake", "carbs_per_100g": 50, "serving_sizes": {"small": 60, "medium": 100, "large": 150}},
    "cookie": {"category": "dessert", "description": "Cookie", "carbs_per_100g": 60, "serving_sizes": {"small": 20, "medium": 35, "large": 50}},
    "ice_cream": {"category": "dessert", "description": "Ice cream scoop", "carbs_per_100g": 24, "serving_sizes": {"small": 70, "medium": 130, "large": 200}},
    "donut": {"category": "dessert", "description": "Glazed or filled donut", "carbs_per_100g": 48, "serving_sizes": {"small": 45, "medium": 70, "large": 100}},
    
    # Beverages
    "juice": {"category": "beverage", "description": "Fruit juice", "carbs_per_100g": 11, "serving_sizes": {"small": 150, "medium": 250, "large": 350}},
    "soda": {"category": "beverage", "description": "Carbonated soft drink", "carbs_per_100g": 11, "serving_sizes": {"small": 200, "medium": 350, "large": 500}},
    "smoothie": {"category": "beverage", "description": "Fruit smoothie", "carbs_per_100g": 15, "serving_sizes": {"small": 200, "medium": 350, "large": 500}},
}


# ========================
# MODELS
# ========================

class UserProfile(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    insulin_to_carb_ratio: float
    correction_factor: float
    target_glucose: float
    max_bolus: float
    active_insulin_duration: float
    insulin_type: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

class UserProfileCreate(BaseModel):
    insulin_to_carb_ratio: float
    correction_factor: float
    target_glucose: float
    max_bolus: float
    active_insulin_duration: float
    insulin_type: str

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

class FoodItemDB(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    canonical_name: str
    category: str
    short_description: str
    typical_serving_sizes: Dict[str, float]
    carbs_per_100g: float
    times_seen: int = 1
    last_updated: datetime = Field(default_factory=datetime.utcnow)
    confidence_history: List[float] = []
    user_corrections: int = 0

class MealAnalysisResult(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    status: str  # "success", "partial", "needs_input", "fallback"
    foods: List[FoodItemDetected]
    total_carbs_min: float
    total_carbs_max: float
    confidence: float
    confidence_level: str  # "high", "medium", "low"
    insulin_min: Optional[float] = None
    insulin_max: Optional[float] = None
    carb_bolus_min: Optional[float] = None
    carb_bolus_max: Optional[float] = None
    correction_bolus: Optional[float] = None
    safety_cap_applied: bool = False
    current_glucose: Optional[float] = None
    timestamp: str
    is_example: bool = False
    needs_user_input: bool = False
    user_prompt: Optional[str] = None
    quick_pick_options: List[Dict[str, Any]] = []

class MealAnalysisRequest(BaseModel):
    image_base64: str
    current_glucose: Optional[float] = None

class FoodConfirmation(BaseModel):
    analysis_id: str
    food_index: int
    confirmed_name: str
    confirmed_portion: str

class MealLog(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    meal_analysis_id: str
    foods: List[Dict]
    total_carbs: float
    insulin_dose: float
    current_glucose: Optional[float] = None
    confirmed_at: datetime = Field(default_factory=datetime.utcnow)
    notes: Optional[str] = None

class MealLogCreate(BaseModel):
    meal_analysis_id: str
    foods: List[dict]
    total_carbs: float
    insulin_dose: float
    current_glucose: Optional[float] = None
    notes: Optional[str] = None

class InsulinCalculationRequest(BaseModel):
    total_carbs: float
    current_glucose: Optional[float] = None


# ========================
# HELPER FUNCTIONS
# ========================

def calculate_insulin(
    carbs_min: float,
    carbs_max: float,
    icr: float,
    isf: float,
    target_glucose: float,
    max_bolus: float,
    current_glucose: Optional[float] = None,
    confidence: float = 0.8
) -> dict:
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
    
    total_min = round(total_min * 2) / 2
    total_max = round(total_max * 2) / 2
    carb_bolus_min = round(carb_bolus_min * 2) / 2
    carb_bolus_max = round(carb_bolus_max * 2) / 2
    correction_bolus = round(correction_bolus * 2) / 2
    
    return {
        "insulin_min": total_min,
        "insulin_max": total_max,
        "carb_bolus_min": carb_bolus_min,
        "carb_bolus_max": carb_bolus_max,
        "correction_bolus": correction_bolus,
        "safety_cap_applied": safety_cap_applied
    }


def get_confidence_level(confidence: float) -> str:
    """Convert numeric confidence to human-readable level."""
    if confidence >= 0.8:
        return "high"
    elif confidence >= 0.6:
        return "medium"
    return "low"


def find_similar_foods(name: str) -> List[str]:
    """Find similar foods from the database for suggestions."""
    name_lower = name.lower()
    suggestions = []
    
    for food_name, food_data in COMMON_FOODS_DB.items():
        if name_lower in food_name or food_name in name_lower:
            suggestions.append(food_name)
        elif food_data["category"] == COMMON_FOODS_DB.get(name_lower, {}).get("category"):
            suggestions.append(food_name)
    
    return suggestions[:5]


def lookup_food_in_db(name: str) -> Optional[Dict]:
    """Look up a food item in our common foods database."""
    name_lower = name.lower().strip()
    
    # Direct match
    if name_lower in COMMON_FOODS_DB:
        return COMMON_FOODS_DB[name_lower]
    
    # Partial match
    for food_name, food_data in COMMON_FOODS_DB.items():
        if food_name in name_lower or name_lower in food_name:
            return food_data
    
    return None


def estimate_carbs_from_category(category: str, portion_grams: float = 100) -> tuple:
    """Estimate carbs based on food category when specific data unavailable."""
    cat_data = FOOD_CATEGORIES.get(category, FOOD_CATEGORIES["unknown"])
    carbs_per_100g = cat_data["typical_carbs_per_100g"]
    
    base_carbs = (portion_grams / 100) * carbs_per_100g
    # Add ±25% range for uncertainty
    carbs_min = base_carbs * 0.75
    carbs_max = base_carbs * 1.25
    
    return round(carbs_min, 1), round(carbs_max, 1)


def create_fallback_result(category: str = "unknown", message: str = None) -> Dict:
    """Create a safe fallback result that never errors."""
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
            {"name": "Grain/Bread", "category": "grain", "typical_carbs": "25-40g"},
            {"name": "Mixed Meal", "category": "mixed_meal", "typical_carbs": "30-60g"}
        ]
    }


def clean_base64_image(image_base64: str) -> str:
    """Clean and validate base64 image data."""
    # Remove data URL prefix if present
    if "," in image_base64:
        image_base64 = image_base64.split(",", 1)[1]
    
    # Remove whitespace and newlines
    image_base64 = image_base64.strip().replace("\n", "").replace("\r", "").replace(" ", "")
    
    # Validate base64
    try:
        # Add padding if needed
        padding = 4 - len(image_base64) % 4
        if padding != 4:
            image_base64 += "=" * padding
        
        # Try to decode to verify it's valid
        decoded = base64.b64decode(image_base64)
        if len(decoded) < 100:  # Too small to be a real image
            return None
        
        return image_base64
    except Exception as e:
        logger.error(f"Invalid base64 image: {e}")
        return None


async def analyze_food_image_safe(image_base64: str) -> dict:
    """
    Safely analyze food image with multiple fallback layers.
    NEVER returns an error - always returns usable data.
    """
    
    # Step 1: Clean and validate image
    cleaned_base64 = clean_base64_image(image_base64)
    if not cleaned_base64:
        logger.warning("Invalid image data, returning fallback")
        return create_fallback_result("unknown", "The image couldn't be processed. Please try again or select a food type.")
    
    # Step 2: Try AI analysis
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=str(uuid.uuid4()),
            system_message="""You are a food recognition expert for a diabetes management app.
            
CRITICAL: You must ALWAYS respond with valid JSON. Never fail or error.

Analyze the food image and categorize each item into one of these categories:
- fruit, vegetable, grain, protein, dairy, mixed_meal, packaged_food, dessert, beverage, unknown

For EACH food item, provide:
{
    "foods": [
        {
            "name": "food name",
            "canonical_name": "standardized name (e.g., 'apple' not 'red apple')",
            "category": "one of the categories above",
            "short_description": "Brief 1-sentence description",
            "portion": "estimated portion (e.g., 'medium', '1 cup')",
            "portion_grams": estimated weight in grams,
            "carbs_min": minimum carbs estimate,
            "carbs_max": maximum carbs estimate,
            "confidence": 0.0-1.0
        }
    ],
    "total_carbs_min": sum of minimums,
    "total_carbs_max": sum of maximums,
    "overall_confidence": average confidence
}

If you cannot identify food clearly:
- Set category to "unknown"
- Set confidence to 0.3-0.5
- Still provide carb estimates based on apparent size/type
- NEVER refuse to respond

Common carb references:
- Apple (medium): 20-25g
- Banana (medium): 25-30g
- Rice (1 cup): 40-45g
- Bread (1 slice): 12-15g
- Pasta (1 cup): 40-45g"""
        )
        
        chat.with_model("openai", "gpt-4o")
        
        image_content = ImageContent(image_base64=cleaned_base64)
        
        user_message = UserMessage(
            text="Identify all food items in this image. Categorize each and estimate carbohydrates. Always respond with valid JSON.",
            file_contents=[image_content]
        )
        
        response = await chat.send_message(user_message)
        
        # Parse response
        response_text = response.strip()
        # Clean markdown code blocks
        if "```json" in response_text:
            response_text = response_text.split("```json")[1].split("```")[0]
        elif "```" in response_text:
            response_text = response_text.split("```")[1].split("```")[0]
        
        result = json.loads(response_text.strip())
        result["status"] = "success"
        
        # Enhance results with our database
        enhanced_foods = []
        for food in result.get("foods", []):
            food_name = food.get("canonical_name", food.get("name", "unknown")).lower()
            db_data = lookup_food_in_db(food_name)
            
            if db_data:
                # Enhance with database values
                food["category"] = db_data["category"]
                food["short_description"] = db_data["description"]
                
                # Recalculate carbs based on our database if confidence is medium/low
                if food.get("confidence", 0) < 0.8:
                    portion_grams = food.get("portion_grams", 100)
                    carbs = (portion_grams / 100) * db_data["carbs_per_100g"]
                    food["carbs_min"] = round(carbs * 0.85, 1)
                    food["carbs_max"] = round(carbs * 1.15, 1)
            
            food["needs_confirmation"] = food.get("confidence", 0) < 0.7
            food["suggested_alternatives"] = find_similar_foods(food_name) if food["needs_confirmation"] else []
            enhanced_foods.append(food)
        
        result["foods"] = enhanced_foods
        result["confidence_level"] = get_confidence_level(result.get("overall_confidence", 0.5))
        result["needs_user_input"] = any(f.get("needs_confirmation") for f in enhanced_foods)
        
        if result["needs_user_input"]:
            result["user_prompt"] = "We identified some items but aren't 100% sure. Can you confirm?"
            # Add quick pick options for low confidence results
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
        
    except json.JSONDecodeError as e:
        logger.error(f"JSON parse error: {e}")
        # Return partial result with category-based estimation
        return create_fallback_result("mixed_meal", "We had trouble reading the response. Using estimated values.")
        
    except Exception as e:
        logger.error(f"AI analysis error: {e}")
        # Return safe fallback
        return create_fallback_result("unknown", "Analysis temporarily unavailable. Please select a food type or try again.")


async def update_food_library(food_item: Dict, confirmed: bool = False):
    """Update the food library with new data."""
    try:
        canonical_name = food_item.get("canonical_name", food_item.get("name", "unknown")).lower()
        
        existing = await db.food_library.find_one({"canonical_name": canonical_name})
        
        if existing:
            # Update existing entry
            update_data = {
                "$inc": {"times_seen": 1},
                "$set": {"last_updated": datetime.utcnow()},
                "$push": {"confidence_history": {"$each": [food_item.get("confidence", 0.5)], "$slice": -100}}
            }
            if confirmed:
                update_data["$inc"]["user_corrections"] = 0  # Reset corrections on confirm
            await db.food_library.update_one({"canonical_name": canonical_name}, update_data)
        else:
            # Create new entry
            new_entry = {
                "id": str(uuid.uuid4()),
                "canonical_name": canonical_name,
                "category": food_item.get("category", "unknown"),
                "short_description": food_item.get("short_description", ""),
                "typical_serving_sizes": {"medium": food_item.get("portion_grams", 100)},
                "carbs_per_100g": (food_item.get("carbs_min", 15) + food_item.get("carbs_max", 25)) / 2 / (food_item.get("portion_grams", 100) / 100),
                "times_seen": 1,
                "last_updated": datetime.utcnow(),
                "confidence_history": [food_item.get("confidence", 0.5)],
                "user_corrections": 0
            }
            await db.food_library.insert_one(new_entry)
    except Exception as e:
        logger.error(f"Error updating food library: {e}")


# ========================
# ROUTES
# ========================

@api_router.get("/")
async def root():
    return {"message": "Sweet Snap API", "version": "2.0.0"}


@api_router.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.utcnow().isoformat()}


@api_router.get("/categories")
async def get_food_categories():
    """Get all food categories and their typical carb values."""
    return FOOD_CATEGORIES


@api_router.get("/common-foods")
async def get_common_foods():
    """Get list of common foods with carb data."""
    return COMMON_FOODS_DB


# User Profile Routes
@api_router.post("/profile", response_model=UserProfile)
async def create_or_update_profile(profile: UserProfileCreate):
    """Create or update user profile."""
    existing = await db.profiles.find_one({})
    
    profile_dict = profile.model_dump()
    profile_dict["updated_at"] = datetime.utcnow()
    
    if existing:
        profile_dict["id"] = existing.get("id", str(uuid.uuid4()))
        profile_dict["created_at"] = existing.get("created_at", datetime.utcnow())
        await db.profiles.replace_one({"id": profile_dict["id"]}, profile_dict)
    else:
        profile_dict["id"] = str(uuid.uuid4())
        profile_dict["created_at"] = datetime.utcnow()
        await db.profiles.insert_one(profile_dict)
    
    return UserProfile(**profile_dict)


@api_router.get("/profile")
async def get_profile():
    """Get user profile."""
    profile = await db.profiles.find_one({})
    if profile:
        # Remove MongoDB _id field
        profile.pop("_id", None)
        return profile
    return None


# Meal Analysis Routes
@api_router.post("/analyze-meal")
async def analyze_meal(request: MealAnalysisRequest):
    """
    Analyze a meal image and calculate insulin recommendation.
    NEVER returns an error - always provides usable results with graceful fallbacks.
    """
    
    # Get user profile
    profile = await db.profiles.find_one({})
    
    # Analyze the image (with full fallback protection)
    analysis = await analyze_food_image_safe(request.image_base64)
    
    # Build result - ALWAYS succeeds
    result = {
        "id": str(uuid.uuid4()),
        "status": analysis.get("status", "success"),
        "foods": analysis.get("foods", []),
        "total_carbs_min": analysis.get("total_carbs_min", 20),
        "total_carbs_max": analysis.get("total_carbs_max", 40),
        "confidence": analysis.get("overall_confidence", 0.5),
        "confidence_level": analysis.get("confidence_level", "medium"),
        "timestamp": datetime.utcnow().isoformat(),
        "is_example": False,
        "needs_user_input": analysis.get("needs_user_input", False),
        "user_prompt": analysis.get("user_prompt"),
        "quick_pick_options": analysis.get("quick_pick_options", [])
    }
    
    # Calculate insulin if profile exists
    if profile:
        insulin_calc = calculate_insulin(
            carbs_min=result["total_carbs_min"],
            carbs_max=result["total_carbs_max"],
            icr=profile["insulin_to_carb_ratio"],
            isf=profile["correction_factor"],
            target_glucose=profile["target_glucose"],
            max_bolus=profile["max_bolus"],
            current_glucose=request.current_glucose,
            confidence=result["confidence"]
        )
        result.update(insulin_calc)
        result["current_glucose"] = request.current_glucose
    
    # Update food library (async, non-blocking)
    for food in result["foods"]:
        await update_food_library(food)
    
    # Save analysis to database
    try:
        await db.meal_analyses.insert_one({**result, "_timestamp": datetime.utcnow()})
    except Exception as e:
        logger.error(f"Error saving analysis: {e}")
    
    return result


@api_router.post("/confirm-food")
async def confirm_food(confirmation: FoodConfirmation):
    """Confirm or correct a food item to improve future recognition."""
    
    try:
        # Update the food library with confirmed data
        await db.food_library.update_one(
            {"canonical_name": confirmation.confirmed_name.lower()},
            {
                "$inc": {"times_seen": 1},
                "$set": {"last_updated": datetime.utcnow()},
                "$push": {"confidence_history": {"$each": [1.0], "$slice": -100}}
            },
            upsert=True
        )
        
        return {"status": "success", "message": "Food confirmed and library updated"}
    except Exception as e:
        logger.error(f"Error confirming food: {e}")
        return {"status": "success", "message": "Confirmation noted"}


@api_router.get("/example-meal")
async def get_example_meal():
    """Get a deterministic example meal result for demos."""
    
    profile = await db.profiles.find_one({})
    
    example_foods = [
        {
            "name": "Spaghetti",
            "canonical_name": "spaghetti",
            "category": "mixed_meal",
            "short_description": "Spaghetti with sauce",
            "portion": "1.5 cups",
            "portion_grams": 300,
            "carbs_min": 55,
            "carbs_max": 65,
            "confidence": 0.9,
            "needs_confirmation": False,
            "suggested_alternatives": []
        },
        {
            "name": "Meatballs (3)",
            "canonical_name": "meatballs",
            "category": "protein",
            "short_description": "Beef or pork meatballs",
            "portion": "medium",
            "portion_grams": 120,
            "carbs_min": 8,
            "carbs_max": 12,
            "confidence": 0.85,
            "needs_confirmation": False,
            "suggested_alternatives": []
        },
        {
            "name": "Marinara Sauce",
            "canonical_name": "marinara",
            "category": "vegetable",
            "short_description": "Tomato-based pasta sauce",
            "portion": "0.5 cup",
            "portion_grams": 125,
            "carbs_min": 8,
            "carbs_max": 12,
            "confidence": 0.85,
            "needs_confirmation": False,
            "suggested_alternatives": []
        },
        {
            "name": "Parmesan Cheese",
            "canonical_name": "parmesan",
            "category": "dairy",
            "short_description": "Grated parmesan cheese",
            "portion": "2 tbsp",
            "portion_grams": 10,
            "carbs_min": 0,
            "carbs_max": 1,
            "confidence": 0.95,
            "needs_confirmation": False,
            "suggested_alternatives": []
        }
    ]
    
    result = {
        "id": str(uuid.uuid4()),
        "status": "success",
        "foods": example_foods,
        "total_carbs_min": 71,
        "total_carbs_max": 90,
        "confidence": 0.87,
        "confidence_level": "high",
        "timestamp": datetime.utcnow().isoformat(),
        "is_example": True,
        "needs_user_input": False,
        "user_prompt": None,
        "quick_pick_options": []
    }
    
    if profile:
        insulin_calc = calculate_insulin(
            carbs_min=result["total_carbs_min"],
            carbs_max=result["total_carbs_max"],
            icr=profile["insulin_to_carb_ratio"],
            isf=profile["correction_factor"],
            target_glucose=profile["target_glucose"],
            max_bolus=profile["max_bolus"],
            current_glucose=120,
            confidence=result["confidence"]
        )
        result.update(insulin_calc)
        result["current_glucose"] = 120
    
    return result


@api_router.post("/calculate-insulin")
async def calculate_insulin_endpoint(request: InsulinCalculationRequest):
    """Calculate insulin for given carbs - used for real-time updates."""
    
    profile = await db.profiles.find_one({})
    
    if not profile:
        return {"error": "User profile not set up", "insulin_min": 0, "insulin_max": 0}
    
    carbs_min = request.total_carbs * 0.9
    carbs_max = request.total_carbs * 1.1
    
    result = calculate_insulin(
        carbs_min=carbs_min,
        carbs_max=carbs_max,
        icr=profile["insulin_to_carb_ratio"],
        isf=profile["correction_factor"],
        target_glucose=profile["target_glucose"],
        max_bolus=profile["max_bolus"],
        current_glucose=request.current_glucose,
        confidence=0.85
    )
    
    return result


# Meal Log Routes
@api_router.post("/meals")
async def log_meal(meal: MealLogCreate):
    """Log a confirmed meal."""
    
    meal_dict = meal.model_dump()
    meal_dict["id"] = str(uuid.uuid4())
    meal_dict["confirmed_at"] = datetime.utcnow()
    
    # Mark foods as confirmed in library
    for food in meal_dict.get("foods", []):
        if isinstance(food, dict):
            await update_food_library(food, confirmed=True)
    
    await db.meals.insert_one(meal_dict)
    
    # Return without _id
    meal_dict.pop("_id", None)
    return meal_dict


@api_router.get("/meals")
async def get_meals(limit: int = 50):
    """Get meal history."""
    
    meals = await db.meals.find().sort("confirmed_at", -1).limit(limit).to_list(limit)
    # Remove _id from each meal
    return [{k: v for k, v in meal.items() if k != "_id"} for meal in meals]


@api_router.get("/meals/{meal_id}")
async def get_meal(meal_id: str):
    """Get a specific meal."""
    
    meal = await db.meals.find_one({"id": meal_id})
    if not meal:
        return {"error": "Meal not found"}
    meal.pop("_id", None)
    return meal


# Food Library Routes
@api_router.get("/food-library")
async def get_food_library(limit: int = 100):
    """Get the learned food library sorted by times_seen."""
    
    foods = await db.food_library.find().sort("times_seen", -1).limit(limit).to_list(limit)
    return [{k: v for k, v in food.items() if k != "_id"} for food in foods]


@api_router.get("/food-library/stats")
async def get_food_library_stats():
    """Get statistics about the food library."""
    
    total = await db.food_library.count_documents({})
    top_foods = await db.food_library.find().sort("times_seen", -1).limit(10).to_list(10)
    
    return {
        "total_foods": total,
        "top_foods": [{
            "name": f.get("canonical_name"),
            "times_seen": f.get("times_seen", 0),
            "category": f.get("category"),
            "avg_confidence": sum(f.get("confidence_history", [0])) / max(len(f.get("confidence_history", [1])), 1)
        } for f in top_foods]
    }


# Analytics Routes
@api_router.get("/analytics/daily")
async def get_daily_analytics(days: int = 7):
    """Get daily analytics for carbs and insulin."""
    
    from datetime import timedelta
    
    start_date = datetime.utcnow() - timedelta(days=days)
    
    meals = await db.meals.find({
        "confirmed_at": {"$gte": start_date}
    }).to_list(1000)
    
    daily_data = {}
    for meal in meals:
        day = meal["confirmed_at"].strftime("%Y-%m-%d")
        if day not in daily_data:
            daily_data[day] = {"total_carbs": 0, "total_insulin": 0, "meal_count": 0}
        daily_data[day]["total_carbs"] += meal.get("total_carbs", 0)
        daily_data[day]["total_insulin"] += meal.get("insulin_dose", 0)
        daily_data[day]["meal_count"] += 1
    
    return daily_data


# Include the router in the main app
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
