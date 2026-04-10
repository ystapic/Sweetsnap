"""
Gemini Food Analyzer — AI food detection from meal photos.

Uses Google Gemini Flash for:
- Food identification
- Portion estimation
- Confidence scoring

Returns STRICT JSON — no hallucinated nutrition values.
Nutrition data comes from USDA (separate module).
"""

import json
import base64
import logging
from google import genai
from google.genai import types

logger = logging.getLogger(__name__)

# Structured JSON schema for Gemini response
FOOD_DETECTION_SCHEMA = {
    "type": "object",
    "properties": {
        "foods": {
            "type": "array",
            "items": {
                "type": "object",
                "properties": {
                    "name": {
                        "type": "string",
                        "description": "Common food name for USDA lookup (e.g., 'white rice', 'grilled chicken breast', 'broccoli')"
                    },
                    "portion_description": {
                        "type": "string",
                        "description": "Human-readable portion description (e.g., '1 cup', '6 oz piece', 'medium bowl')"
                    },
                    "estimated_grams": {
                        "type": "number",
                        "description": "Estimated weight in grams"
                    },
                    "category": {
                        "type": "string",
                        "description": "Food category: fruit, vegetable, grain, protein, dairy, mixed_meal, packaged_food, dessert, beverage, unknown"
                    }
                },
                "required": ["name", "portion_description", "estimated_grams", "category"]
            }
        },
        "confidence": {
            "type": "number",
            "description": "Overall confidence score 0.0 to 1.0"
        },
        "needs_clarification": {
            "type": "boolean",
            "description": "True if the image is unclear and user input would help"
        },
        "clarification_question": {
            "type": "string",
            "description": "One clarification question if needs_clarification is true, null otherwise"
        },
        "meal_description": {
            "type": "string",
            "description": "Brief description of the overall meal"
        }
    },
    "required": ["foods", "confidence", "needs_clarification", "meal_description"]
}

FOOD_DETECTION_PROMPT = """You are a food detection AI for a diabetes management app.

Analyze this meal photo and identify ALL visible food items.

RULES:
- Identify each food item separately
- Use common food names that would match USDA FoodData Central database
- Estimate portion sizes in grams based on visual cues (plate size, utensils, etc.)
- Be conservative with portion estimates
- Set confidence between 0.0-1.0 based on image clarity and food visibility
- If confidence < 0.6, set needs_clarification to true and ask ONE specific question
- DO NOT estimate carbs or nutrition values — that's done separately via USDA
- For mixed dishes (e.g., stir fry), break down into individual components when possible
- Use simple, searchable food names (e.g., "white rice" not "steamed jasmine rice pilaf")

{text_description}

Respond with structured JSON only."""


async def analyze_food_image(
    image_base64: str,
    api_key: str,
    text_description: str = None,
    model_name: str = "gemini-2.5-flash"
) -> dict:
    """
    Analyze a food image using Gemini Flash.
    
    Returns:
        dict with foods, confidence, needs_clarification, etc.
    """
    try:
        client = genai.Client(api_key=api_key)
        
        # Build prompt with optional text description
        extra_context = ""
        if text_description:
            extra_context = f"\nUser's description of the meal: {text_description}"
        
        prompt = FOOD_DETECTION_PROMPT.format(text_description=extra_context)
        
        # Prepare image data - fix base64 padding if needed
        padded_base64 = image_base64
        padding_needed = len(padded_base64) % 4
        if padding_needed:
            padded_base64 += '=' * (4 - padding_needed)
        image_bytes = base64.b64decode(padded_base64)
        image_part = types.Part.from_bytes(data=image_bytes, mime_type="image/jpeg")
        
        # Configure structured JSON output
        config = types.GenerateContentConfig(
            response_mime_type="application/json",
            response_json_schema=FOOD_DETECTION_SCHEMA,
            temperature=0.2,  # Low temperature for consistent detection
        )
        
        # Call Gemini
        response = client.models.generate_content(
            model=model_name,
            contents=[image_part, prompt],
            config=config
        )
        
        # Parse response
        result = json.loads(response.text)
        
        # Validate and sanitize
        if "foods" not in result or not isinstance(result["foods"], list):
            result["foods"] = []
        
        if "confidence" not in result:
            result["confidence"] = 0.5
        
        # Clamp confidence
        result["confidence"] = max(0.0, min(1.0, result["confidence"]))
        
        # Ensure all foods have required fields
        validated_foods = []
        for food in result["foods"]:
            validated_food = {
                "name": food.get("name", "Unknown food"),
                "portion_description": food.get("portion_description", "1 serving"),
                "estimated_grams": food.get("estimated_grams", 100),
                "category": food.get("category", "unknown"),
            }
            validated_foods.append(validated_food)
        
        result["foods"] = validated_foods
        
        logger.info(f"Gemini detected {len(validated_foods)} foods with confidence {result['confidence']:.2f}")
        return result
        
    except json.JSONDecodeError as e:
        logger.error(f"Gemini JSON parse error: {e}")
        return _create_fallback_detection(text_description)
    except Exception as e:
        logger.error(f"Gemini analysis error: {e}")
        return _create_fallback_detection(text_description)


def _create_fallback_detection(text_description: str = None) -> dict:
    """Create a fallback response when Gemini fails."""
    return {
        "foods": [],
        "confidence": 0.0,
        "needs_clarification": True,
        "clarification_question": "We couldn't analyze the image. Could you describe what foods are in your meal?",
        "meal_description": text_description or "Unable to detect foods from image"
    }
