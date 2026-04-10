"""
USDA FoodData Central Integration — Validated carb values.

Uses USDA FoodData Central API to:
- Search for foods by name
- Retrieve carbohydrate values per 100g
- Normalize to detected portion sizes
- Provide USDA food IDs for traceability

Priority order:
1. Foundation Foods
2. Survey Foods (FNDDS)
3. Branded Foods
4. SR Legacy (fallback)
"""

import httpx
import logging
from typing import Optional

logger = logging.getLogger(__name__)

USDA_BASE_URL = "https://api.nal.usda.gov/fdc/v1"

# Nutrient IDs we care about
NUTRIENT_IDS = {
    "carbs": 1005,       # Carbohydrate, by difference (g)
    "fiber": 1079,       # Fiber, total dietary (g)
    "sugar": 2000,       # Sugars, total including NLEA (g)
    "protein": 1003,     # Protein (g)
    "fat": 1004,         # Total lipid (fat) (g)
    "calories": 1008,    # Energy (kcal)
}

# Data type priority (higher = better match)
DATA_TYPE_PRIORITY = {
    "Foundation": 4,
    "Survey (FNDDS)": 3,
    "Branded": 2,
    "SR Legacy": 1,
}


async def lookup_food_nutrition(
    food_name: str,
    api_key: str,
    estimated_grams: float = 100.0,
) -> dict:
    """
    Look up nutrition data for a food from USDA FoodData Central.
    
    Args:
        food_name: Common food name (e.g., "white rice", "chicken breast")
        api_key: USDA FoodData Central API key
        estimated_grams: Estimated portion in grams
    
    Returns:
        dict with carbs, fiber, protein, fat, calories, usda_food_id, etc.
    """
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            # Search USDA
            search_results = await _search_usda(client, food_name, api_key)
            
            if not search_results:
                logger.warning(f"No USDA results for: {food_name}")
                return _create_fallback_nutrition(food_name, estimated_grams)
            
            # Pick best match
            best_match = _select_best_match(search_results, food_name)
            
            if not best_match:
                return _create_fallback_nutrition(food_name, estimated_grams)
            
            # Extract nutrition per 100g
            nutrition_per_100g = _extract_nutrients(best_match)
            
            # Scale to estimated portion
            scale_factor = estimated_grams / 100.0
            
            return {
                "food_name": food_name,
                "usda_description": best_match.get("description", food_name),
                "usda_fdc_id": best_match.get("fdcId"),
                "usda_data_type": best_match.get("dataType", "Unknown"),
                "serving_size_grams": estimated_grams,
                "carbs_per_100g": nutrition_per_100g.get("carbs", 0),
                "carbs_total": round(nutrition_per_100g.get("carbs", 0) * scale_factor, 1),
                "fiber_total": round(nutrition_per_100g.get("fiber", 0) * scale_factor, 1),
                "sugar_total": round(nutrition_per_100g.get("sugar", 0) * scale_factor, 1),
                "protein_total": round(nutrition_per_100g.get("protein", 0) * scale_factor, 1),
                "fat_total": round(nutrition_per_100g.get("fat", 0) * scale_factor, 1),
                "calories_total": round(nutrition_per_100g.get("calories", 0) * scale_factor, 1),
                "matched": True,
            }
            
    except httpx.TimeoutException:
        logger.error(f"USDA API timeout for: {food_name}")
        return _create_fallback_nutrition(food_name, estimated_grams)
    except Exception as e:
        logger.error(f"USDA lookup error for {food_name}: {e}")
        return _create_fallback_nutrition(food_name, estimated_grams)


async def lookup_multiple_foods(
    foods: list[dict],
    api_key: str,
) -> list[dict]:
    """
    Look up nutrition for multiple foods detected by AI.
    
    Args:
        foods: List of dicts with 'name' and 'estimated_grams'
        api_key: USDA API key
    
    Returns:
        List of nutrition results with USDA data
    """
    results = []
    for food in foods:
        nutrition = await lookup_food_nutrition(
            food_name=food.get("name", "unknown"),
            api_key=api_key,
            estimated_grams=food.get("estimated_grams", 100),
        )
        # Merge AI detection data with USDA nutrition
        nutrition["portion_description"] = food.get("portion_description", "1 serving")
        nutrition["category"] = food.get("category", "unknown")
        nutrition["ai_detected_name"] = food.get("name", "unknown")
        results.append(nutrition)
    
    return results


async def _search_usda(
    client: httpx.AsyncClient,
    query: str,
    api_key: str,
    page_size: int = 10,
) -> list:
    """Search USDA FoodData Central for a food."""
    url = f"{USDA_BASE_URL}/foods/search"
    params = {
        "query": query,
        "pageSize": page_size,
        "api_key": api_key,
    }
    
    response = await client.get(url, params=params)
    response.raise_for_status()
    data = response.json()
    
    return data.get("foods", [])


def _select_best_match(results: list, query: str) -> Optional[dict]:
    """
    Select the best USDA match based on data type priority and relevance.
    
    Priority: Foundation > Survey (FNDDS) > Branded > SR Legacy
    """
    if not results:
        return None
    
    # Score each result
    scored = []
    query_lower = query.lower().strip()
    
    for food in results:
        score = 0
        
        # Data type priority
        data_type = food.get("dataType", "Unknown")
        score += DATA_TYPE_PRIORITY.get(data_type, 0) * 10
        
        # Name similarity bonus
        description = food.get("description", "").lower()
        if query_lower in description:
            score += 20
        if description.startswith(query_lower):
            score += 10
        
        # Has carb data bonus
        nutrients = food.get("foodNutrients", [])
        has_carbs = any(
            n.get("nutrientId") == NUTRIENT_IDS["carbs"] or 
            n.get("nutrientNumber") == "205"
            for n in nutrients
        )
        if has_carbs:
            score += 15
        
        scored.append((score, food))
    
    # Sort by score descending
    scored.sort(key=lambda x: x[0], reverse=True)
    
    return scored[0][1] if scored else None


def _extract_nutrients(food: dict) -> dict:
    """Extract nutrient values per 100g from a USDA food record."""
    nutrients = food.get("foodNutrients", [])
    result = {}
    
    for nutrient in nutrients:
        nutrient_id = nutrient.get("nutrientId")
        nutrient_number = nutrient.get("nutrientNumber", "")
        value = nutrient.get("value", 0)
        
        # Match by nutrient ID or number
        if nutrient_id == NUTRIENT_IDS["carbs"] or nutrient_number == "205":
            result["carbs"] = value
        elif nutrient_id == NUTRIENT_IDS["fiber"] or nutrient_number == "291":
            result["fiber"] = value
        elif nutrient_id == NUTRIENT_IDS["sugar"] or nutrient_number == "269":
            result["sugar"] = value
        elif nutrient_id == NUTRIENT_IDS["protein"] or nutrient_number == "203":
            result["protein"] = value
        elif nutrient_id == NUTRIENT_IDS["fat"] or nutrient_number == "204":
            result["fat"] = value
        elif nutrient_id == NUTRIENT_IDS["calories"] or nutrient_number == "208":
            result["calories"] = value
    
    return result


def _create_fallback_nutrition(food_name: str, estimated_grams: float) -> dict:
    """Create a fallback when USDA lookup fails."""
    return {
        "food_name": food_name,
        "usda_description": f"{food_name} (estimated)",
        "usda_fdc_id": None,
        "usda_data_type": "Fallback",
        "serving_size_grams": estimated_grams,
        "carbs_per_100g": 0,
        "carbs_total": 0,
        "fiber_total": 0,
        "sugar_total": 0,
        "protein_total": 0,
        "fat_total": 0,
        "calories_total": 0,
        "matched": False,
    }
