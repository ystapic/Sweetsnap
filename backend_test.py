#!/usr/bin/env python3
"""
Sweet Snap Backend API Testing - NEW Gemini + USDA Pipeline Focus

Tests the specific endpoints mentioned in the review request:
1. POST /api/usda-lookup (single and multiple foods)
2. POST /api/analyze-meal (full analysis pipeline)
3. GET /api/example-meal
4. GET /api/health
5. GET /api/profile

Backend URL: https://sweet-snap-metabolic.preview.emergentagent.com/api
"""

import requests
import json
import base64
import sys
from datetime import datetime

# Backend URL from frontend .env
BACKEND_URL = "https://sweet-snap-metabolic.preview.emergentagent.com/api"

def log_test(test_name, status, details=""):
    """Log test results with timestamp."""
    timestamp = datetime.now().strftime("%H:%M:%S")
    status_symbol = "✅" if status == "PASS" else "❌" if status == "FAIL" else "⚠️"
    print(f"[{timestamp}] {status_symbol} {test_name}")
    if details:
        print(f"    {details}")
    print()

def test_health_endpoint():
    """Test GET /api/health endpoint."""
    try:
        response = requests.get(f"{BACKEND_URL}/health", timeout=10)
        
        if response.status_code == 200:
            data = response.json()
            if "status" in data and data["status"] == "healthy":
                log_test("Health Check", "PASS", f"Status: {data['status']}, Timestamp: {data.get('timestamp', 'N/A')}")
                return True
            else:
                log_test("Health Check", "FAIL", f"Unexpected response: {data}")
                return False
        else:
            log_test("Health Check", "FAIL", f"HTTP {response.status_code}: {response.text}")
            return False
            
    except Exception as e:
        log_test("Health Check", "FAIL", f"Exception: {str(e)}")
        return False

def test_profile_endpoint():
    """Test GET /api/profile endpoint."""
    try:
        response = requests.get(f"{BACKEND_URL}/profile", timeout=10)
        
        if response.status_code == 200:
            data = response.json()
            if data is None:
                log_test("Profile Endpoint", "PASS", "No profile found (expected for fresh install)")
                return True
            elif isinstance(data, dict) and "insulin_to_carb_ratio" in data:
                log_test("Profile Endpoint", "PASS", f"Profile found with ICR: {data.get('insulin_to_carb_ratio')}")
                return True
            else:
                log_test("Profile Endpoint", "FAIL", f"Unexpected profile structure: {data}")
                return False
        else:
            log_test("Profile Endpoint", "FAIL", f"HTTP {response.status_code}: {response.text}")
            return False
            
    except Exception as e:
        log_test("Profile Endpoint", "FAIL", f"Exception: {str(e)}")
        return False

def test_usda_lookup_single():
    """Test POST /api/usda-lookup with single food."""
    try:
        payload = {
            "food_name": "chicken breast",
            "portion_grams": 150
        }
        
        response = requests.post(
            f"{BACKEND_URL}/usda-lookup",
            json=payload,
            headers={"Content-Type": "application/json"},
            timeout=15
        )
        
        if response.status_code == 200:
            data = response.json()
            required_fields = ["usda_fdc_id", "carbs_total", "matched"]
            
            missing_fields = [field for field in required_fields if field not in data]
            if missing_fields:
                log_test("USDA Lookup (Single)", "FAIL", f"Missing fields: {missing_fields}")
                return False
            
            carbs = data.get("carbs_total", 0)
            matched = data.get("matched", False)
            fdc_id = data.get("usda_fdc_id")
            
            log_test("USDA Lookup (Single)", "PASS", 
                    f"Chicken breast (150g): {carbs}g carbs, USDA ID: {fdc_id}, Matched: {matched}")
            return True
        else:
            log_test("USDA Lookup (Single)", "FAIL", f"HTTP {response.status_code}: {response.text}")
            return False
            
    except Exception as e:
        log_test("USDA Lookup (Single)", "FAIL", f"Exception: {str(e)}")
        return False

def test_usda_lookup_multiple():
    """Test POST /api/usda-lookup with multiple foods."""
    test_foods = [
        {"food_name": "white rice", "portion_grams": 200},
        {"food_name": "broccoli", "portion_grams": 100},
        {"food_name": "banana", "portion_grams": 120}
    ]
    
    results = []
    for food in test_foods:
        try:
            response = requests.post(
                f"{BACKEND_URL}/usda-lookup",
                json=food,
                headers={"Content-Type": "application/json"},
                timeout=15
            )
            
            if response.status_code == 200:
                data = response.json()
                carbs = data.get("carbs_total", 0)
                matched = data.get("matched", False)
                fdc_id = data.get("usda_fdc_id")
                
                results.append({
                    "food": food["food_name"],
                    "grams": food["portion_grams"],
                    "carbs": carbs,
                    "matched": matched,
                    "fdc_id": fdc_id,
                    "success": True
                })
            else:
                results.append({
                    "food": food["food_name"],
                    "success": False,
                    "error": f"HTTP {response.status_code}"
                })
                
        except Exception as e:
            results.append({
                "food": food["food_name"],
                "success": False,
                "error": str(e)
            })
    
    # Check results
    successful = [r for r in results if r.get("success")]
    if len(successful) == len(test_foods):
        details = []
        for r in successful:
            details.append(f"{r['food']} ({r['grams']}g): {r['carbs']}g carbs, matched: {r['matched']}")
        
        log_test("USDA Lookup (Multiple)", "PASS", "; ".join(details))
        return True
    else:
        failed = [r for r in results if not r.get("success")]
        details = [r['food'] + ": " + r.get('error', 'Unknown error') for r in failed]
        log_test("USDA Lookup (Multiple)", "FAIL", f"Failed: {'; '.join(details)}")
        return False

def test_analyze_meal_pipeline():
    """Test POST /api/analyze-meal - Full Gemini + USDA pipeline."""
    try:
        # Create a simple test image (1x1 pixel PNG in base64)
        test_image_b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
        
        payload = {
            "image_base64": test_image_b64,
            "text_description": "chicken with rice and vegetables",
            "current_glucose": 120
        }
        
        response = requests.post(
            f"{BACKEND_URL}/analyze-meal",
            json=payload,
            headers={"Content-Type": "application/json"},
            timeout=30  # Longer timeout for AI processing
        )
        
        if response.status_code == 200:
            data = response.json()
            required_fields = ["foods", "total_carbs", "confidence", "data_source"]
            
            missing_fields = [field for field in required_fields if field not in data]
            if missing_fields:
                log_test("Analyze Meal Pipeline", "FAIL", f"Missing fields: {missing_fields}")
                return False
            
            foods = data.get("foods", [])
            total_carbs = data.get("total_carbs", 0)
            confidence = data.get("confidence", 0)
            data_source = data.get("data_source", "Unknown")
            
            # Check for insulin calculation fields
            has_insulin = "insulin_min" in data and "insulin_max" in data
            
            log_test("Analyze Meal Pipeline", "PASS", 
                    f"Detected {len(foods)} foods, {total_carbs}g carbs, confidence: {confidence:.2f}, "
                    f"source: {data_source}, insulin calc: {has_insulin}")
            return True
        else:
            log_test("Analyze Meal Pipeline", "FAIL", f"HTTP {response.status_code}: {response.text}")
            return False
            
    except Exception as e:
        log_test("Analyze Meal Pipeline", "FAIL", f"Exception: {str(e)}")
        return False

def test_example_meal():
    """Test GET /api/example-meal endpoint."""
    try:
        response = requests.get(f"{BACKEND_URL}/example-meal", timeout=10)
        
        if response.status_code == 200:
            data = response.json()
            
            if "foods" in data and isinstance(data["foods"], list) and len(data["foods"]) > 0:
                foods = data["foods"]
                total_carbs_min = data.get("total_carbs_min", 0)
                total_carbs_max = data.get("total_carbs_max", 0)
                
                log_test("Example Meal", "PASS", 
                        f"Returns {len(foods)} foods with {total_carbs_min}-{total_carbs_max}g carbs")
                return True
            else:
                log_test("Example Meal", "FAIL", f"No foods in response: {data}")
                return False
        else:
            log_test("Example Meal", "FAIL", f"HTTP {response.status_code}: {response.text}")
            return False
            
    except Exception as e:
        log_test("Example Meal", "FAIL", f"Exception: {str(e)}")
        return False

def main():
    """Run all backend API tests."""
    print("=" * 80)
    print("SWEET SNAP BACKEND API TESTING - NEW GEMINI + USDA PIPELINE")
    print("=" * 80)
    print(f"Backend URL: {BACKEND_URL}")
    print(f"Test started at: {datetime.now().strftime('%Y-%m-%d %H:%M:%S')}")
    print()
    
    # Track test results
    tests = [
        ("Health Check", test_health_endpoint),
        ("Profile Endpoint", test_profile_endpoint),
        ("Example Meal", test_example_meal),
        ("USDA Lookup (Single)", test_usda_lookup_single),
        ("USDA Lookup (Multiple)", test_usda_lookup_multiple),
        ("Analyze Meal Pipeline", test_analyze_meal_pipeline),
    ]
    
    passed = 0
    total = len(tests)
    
    for test_name, test_func in tests:
        if test_func():
            passed += 1
    
    print("=" * 80)
    print(f"TEST SUMMARY: {passed}/{total} tests passed")
    
    if passed == total:
        print("🎉 ALL TESTS PASSED - Backend is ready!")
        return 0
    else:
        print(f"⚠️  {total - passed} tests failed - see details above")
        return 1

if __name__ == "__main__":
    sys.exit(main())