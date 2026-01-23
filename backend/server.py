from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime
import base64
import json

# Import emergent integrations
from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'sweet_snap')]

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
# MODELS
# ========================

class UserProfile(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    insulin_to_carb_ratio: float  # ICR: grams per unit
    correction_factor: float  # ISF: mg/dL per unit
    target_glucose: float  # Target BG in mg/dL
    max_bolus: float  # Maximum insulin dose in units
    active_insulin_duration: float  # Hours
    insulin_type: str  # "humalog", "lispro", "rapid-acting"
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

class UserProfileCreate(BaseModel):
    insulin_to_carb_ratio: float
    correction_factor: float
    target_glucose: float
    max_bolus: float
    active_insulin_duration: float
    insulin_type: str

class FoodItem(BaseModel):
    name: str
    portion: str
    carbs_min: float
    carbs_max: float
    confidence: float

class MealAnalysis(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    foods: List[FoodItem]
    total_carbs_min: float
    total_carbs_max: float
    confidence: float
    insulin_min: Optional[float] = None
    insulin_max: Optional[float] = None
    carb_bolus_min: Optional[float] = None
    carb_bolus_max: Optional[float] = None
    correction_bolus: Optional[float] = None
    safety_cap_applied: bool = False
    current_glucose: Optional[float] = None
    timestamp: datetime = Field(default_factory=datetime.utcnow)
    image_base64: Optional[str] = None
    is_example: bool = False

class MealAnalysisRequest(BaseModel):
    image_base64: str
    current_glucose: Optional[float] = None

class MealLog(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    meal_analysis_id: str
    foods: List[FoodItem]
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
    
    # Carb bolus calculation
    carb_bolus_min = carbs_min / icr
    carb_bolus_max = carbs_max / icr
    
    # Correction bolus (if current glucose provided)
    correction_bolus = 0.0
    if current_glucose and current_glucose > target_glucose:
        correction_bolus = (current_glucose - target_glucose) / isf
    
    # Total insulin
    total_min = carb_bolus_min + correction_bolus
    total_max = carb_bolus_max + correction_bolus
    
    # Widen range if confidence is low
    if confidence < 0.7:
        range_adjustment = (total_max - total_min) * 0.3
        total_min = max(0, total_min - range_adjustment)
        total_max = total_max + range_adjustment
    
    # Apply safety cap
    safety_cap_applied = False
    if total_max > max_bolus:
        total_max = max_bolus
        safety_cap_applied = True
    if total_min > max_bolus:
        total_min = max_bolus
        safety_cap_applied = True
    
    # Round to 0.5u increments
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


async def analyze_food_image(image_base64: str) -> dict:
    """Use GPT-4o to analyze food image and estimate carbs."""
    
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=str(uuid.uuid4()),
            system_message="""You are a nutritional analysis expert. Analyze food images and estimate carbohydrate content.
            
IMPORTANT: You must respond with ONLY valid JSON, no other text before or after.

For each food item you identify, provide:
- name: The food name
- portion: Estimated portion size (e.g., "1 cup", "medium", "large")
- carbs_min: Minimum estimated carbs in grams
- carbs_max: Maximum estimated carbs in grams
- confidence: Your confidence level (0.0 to 1.0)

Response format (JSON only):
{
    "foods": [
        {"name": "rice", "portion": "1 cup", "carbs_min": 40, "carbs_max": 50, "confidence": 0.85}
    ],
    "total_carbs_min": 40,
    "total_carbs_max": 50,
    "overall_confidence": 0.85
}

Be conservative with estimates. For diabetes management, it's better to slightly overestimate carbs than underestimate."""
        )
        
        chat.with_model("openai", "gpt-4o")
        
        # Create image content
        image_content = ImageContent(image_base64=image_base64)
        
        user_message = UserMessage(
            text="Analyze this meal image. Identify all food items and estimate their carbohydrate content. Provide a range for uncertainty. Return ONLY valid JSON.",
            image_contents=[image_content]
        )
        
        response = await chat.send_message(user_message)
        
        # Parse the JSON response
        try:
            # Try to find JSON in the response
            response_text = response.strip()
            if response_text.startswith("```json"):
                response_text = response_text[7:]
            if response_text.startswith("```"):
                response_text = response_text[3:]
            if response_text.endswith("```"):
                response_text = response_text[:-3]
            
            result = json.loads(response_text.strip())
            return result
        except json.JSONDecodeError as e:
            logger.error(f"Failed to parse LLM response: {e}")
            logger.error(f"Response was: {response}")
            # Return default analysis if parsing fails
            return {
                "foods": [{"name": "Unidentified meal", "portion": "1 serving", "carbs_min": 30, "carbs_max": 60, "confidence": 0.4}],
                "total_carbs_min": 30,
                "total_carbs_max": 60,
                "overall_confidence": 0.4
            }
            
    except Exception as e:
        logger.error(f"Error analyzing image: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to analyze image: {str(e)}")


# ========================
# ROUTES
# ========================

@api_router.get("/")
async def root():
    return {"message": "Sweet Snap API", "version": "1.0.0"}


@api_router.get("/health")
async def health_check():
    return {"status": "healthy", "timestamp": datetime.utcnow().isoformat()}


# User Profile Routes
@api_router.post("/profile", response_model=UserProfile)
async def create_or_update_profile(profile: UserProfileCreate):
    """Create or update user profile."""
    # Check if profile exists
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


@api_router.get("/profile", response_model=Optional[UserProfile])
async def get_profile():
    """Get user profile."""
    profile = await db.profiles.find_one({})
    if profile:
        return UserProfile(**profile)
    return None


# Meal Analysis Routes
@api_router.post("/analyze-meal")
async def analyze_meal(request: MealAnalysisRequest):
    """Analyze a meal image and calculate insulin recommendation."""
    
    # Get user profile
    profile = await db.profiles.find_one({})
    
    # Analyze the image
    analysis = await analyze_food_image(request.image_base64)
    
    # Build food items
    foods = [FoodItem(**food) for food in analysis.get("foods", [])]
    
    result = {
        "id": str(uuid.uuid4()),
        "foods": [f.model_dump() for f in foods],
        "total_carbs_min": analysis.get("total_carbs_min", 0),
        "total_carbs_max": analysis.get("total_carbs_max", 0),
        "confidence": analysis.get("overall_confidence", 0.5),
        "timestamp": datetime.utcnow().isoformat(),
        "is_example": False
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
    
    # Save analysis to database
    await db.meal_analyses.insert_one(result)
    
    return result


@api_router.get("/example-meal")
async def get_example_meal():
    """Get a deterministic example meal result for demos."""
    
    # Get user profile
    profile = await db.profiles.find_one({})
    
    # Deterministic example: Spaghetti with Meatballs
    example_foods = [
        {"name": "Spaghetti", "portion": "1.5 cups", "carbs_min": 55, "carbs_max": 65, "confidence": 0.9},
        {"name": "Meatballs (3)", "portion": "medium", "carbs_min": 8, "carbs_max": 12, "confidence": 0.85},
        {"name": "Marinara Sauce", "portion": "0.5 cup", "carbs_min": 8, "carbs_max": 12, "confidence": 0.85},
        {"name": "Parmesan Cheese", "portion": "2 tbsp", "carbs_min": 0, "carbs_max": 1, "confidence": 0.95}
    ]
    
    result = {
        "id": str(uuid.uuid4()),
        "foods": example_foods,
        "total_carbs_min": 71,
        "total_carbs_max": 90,
        "confidence": 0.87,
        "timestamp": datetime.utcnow().isoformat(),
        "is_example": True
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
            current_glucose=120,  # Default glucose for demo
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
        raise HTTPException(status_code=400, detail="User profile not set up")
    
    # Estimate a range based on single carb value (±10%)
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
@api_router.post("/meals", response_model=MealLog)
async def log_meal(meal: MealLogCreate):
    """Log a confirmed meal."""
    
    meal_dict = meal.model_dump()
    meal_dict["id"] = str(uuid.uuid4())
    meal_dict["confirmed_at"] = datetime.utcnow()
    
    # Convert foods to FoodItem format if needed
    foods = []
    for food in meal_dict.get("foods", []):
        if isinstance(food, dict):
            foods.append(FoodItem(**food))
    meal_dict["foods"] = [f.model_dump() for f in foods]
    
    await db.meals.insert_one(meal_dict)
    
    return MealLog(**meal_dict)


@api_router.get("/meals", response_model=List[MealLog])
async def get_meals(limit: int = 50):
    """Get meal history."""
    
    meals = await db.meals.find().sort("confirmed_at", -1).limit(limit).to_list(limit)
    return [MealLog(**meal) for meal in meals]


@api_router.get("/meals/{meal_id}", response_model=MealLog)
async def get_meal(meal_id: str):
    """Get a specific meal."""
    
    meal = await db.meals.find_one({"id": meal_id})
    if not meal:
        raise HTTPException(status_code=404, detail="Meal not found")
    return MealLog(**meal)


# Analytics Routes
@api_router.get("/analytics/daily")
async def get_daily_analytics(days: int = 7):
    """Get daily analytics for carbs and insulin."""
    
    from datetime import timedelta
    
    start_date = datetime.utcnow() - timedelta(days=days)
    
    meals = await db.meals.find({
        "confirmed_at": {"$gte": start_date}
    }).to_list(1000)
    
    # Group by day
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
