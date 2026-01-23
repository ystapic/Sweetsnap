#!/usr/bin/env python3
"""
Sweet Snap Backend API Testing Suite
Tests all backend endpoints for the diabetes app
"""

import requests
import json
import base64
import time
from datetime import datetime
from typing import Dict, Any, Optional

# Base URL from frontend environment
BASE_URL = "https://insulin-guide.preview.emergentagent.com/api"

class SweetSnapTester:
    def __init__(self):
        self.base_url = BASE_URL
        self.session = requests.Session()
        self.profile_created = False
        self.test_results = []
        
    def log_test(self, test_name: str, success: bool, details: str = "", response_data: Any = None):
        """Log test results"""
        result = {
            "test": test_name,
            "success": success,
            "details": details,
            "timestamp": datetime.now().isoformat(),
            "response_data": response_data
        }
        self.test_results.append(result)
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status} {test_name}: {details}")
        
    def test_health_check(self):
        """Test GET /api/health endpoint"""
        try:
            response = self.session.get(f"{self.base_url}/health", timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                if "status" in data and data["status"] == "healthy":
                    self.log_test("Health Check", True, "API is healthy", data)
                    return True
                else:
                    self.log_test("Health Check", False, f"Unexpected response format: {data}")
                    return False
            else:
                self.log_test("Health Check", False, f"HTTP {response.status_code}: {response.text}")
                return False
                
        except Exception as e:
            self.log_test("Health Check", False, f"Request failed: {str(e)}")
            return False
    
    def test_create_profile(self):
        """Test POST /api/profile endpoint"""
        try:
            # Test profile data based on diabetes management standards
            profile_data = {
                "insulin_to_carb_ratio": 12.0,  # 12g carbs per 1 unit insulin
                "correction_factor": 50.0,      # 50 mg/dL per 1 unit insulin
                "target_glucose": 120.0,        # Target blood glucose
                "max_bolus": 15.0,              # Maximum insulin dose safety cap
                "active_insulin_duration": 4.0, # Hours
                "insulin_type": "humalog"       # Rapid-acting insulin
            }
            
            response = self.session.post(
                f"{self.base_url}/profile",
                json=profile_data,
                timeout=10
            )
            
            if response.status_code == 200:
                data = response.json()
                # Verify all required fields are present
                required_fields = ["id", "insulin_to_carb_ratio", "correction_factor", 
                                 "target_glucose", "max_bolus", "active_insulin_duration", "insulin_type"]
                
                missing_fields = [field for field in required_fields if field not in data]
                if missing_fields:
                    self.log_test("Create Profile", False, f"Missing fields: {missing_fields}")
                    return False
                
                # Verify data matches what we sent
                for key, value in profile_data.items():
                    if data.get(key) != value:
                        self.log_test("Create Profile", False, f"Field {key} mismatch: expected {value}, got {data.get(key)}")
                        return False
                
                self.profile_created = True
                self.log_test("Create Profile", True, "Profile created successfully", data)
                return True
            else:
                self.log_test("Create Profile", False, f"HTTP {response.status_code}: {response.text}")
                return False
                
        except Exception as e:
            self.log_test("Create Profile", False, f"Request failed: {str(e)}")
            return False
    
    def test_get_profile(self):
        """Test GET /api/profile endpoint"""
        try:
            response = self.session.get(f"{self.base_url}/profile", timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                
                if data is None:
                    if not self.profile_created:
                        self.log_test("Get Profile", True, "No profile exists (expected)")
                        return True
                    else:
                        self.log_test("Get Profile", False, "Profile should exist but returned None")
                        return False
                
                # Verify profile structure
                required_fields = ["id", "insulin_to_carb_ratio", "correction_factor", 
                                 "target_glucose", "max_bolus", "active_insulin_duration", "insulin_type"]
                
                missing_fields = [field for field in required_fields if field not in data]
                if missing_fields:
                    self.log_test("Get Profile", False, f"Missing fields: {missing_fields}")
                    return False
                
                self.log_test("Get Profile", True, "Profile retrieved successfully", data)
                return True
            else:
                self.log_test("Get Profile", False, f"HTTP {response.status_code}: {response.text}")
                return False
                
        except Exception as e:
            self.log_test("Get Profile", False, f"Request failed: {str(e)}")
            return False
    
    def test_example_meal(self):
        """Test GET /api/example-meal endpoint"""
        try:
            response = self.session.get(f"{self.base_url}/example-meal", timeout=10)
            
            if response.status_code == 200:
                data = response.json()
                
                # Verify required fields
                required_fields = ["id", "foods", "total_carbs_min", "total_carbs_max", 
                                 "confidence", "is_example"]
                
                missing_fields = [field for field in required_fields if field not in data]
                if missing_fields:
                    self.log_test("Example Meal", False, f"Missing fields: {missing_fields}")
                    return False
                
                # Verify it's marked as example
                if not data.get("is_example"):
                    self.log_test("Example Meal", False, "is_example should be True")
                    return False
                
                # Verify carb range is within expected bounds (71-90g as per requirements)
                carbs_min = data.get("total_carbs_min", 0)
                carbs_max = data.get("total_carbs_max", 0)
                
                if not (70 <= carbs_min <= 75 and 85 <= carbs_max <= 95):
                    self.log_test("Example Meal", False, f"Carb range {carbs_min}-{carbs_max}g outside expected 71-90g range")
                    return False
                
                # Verify foods list contains expected items
                foods = data.get("foods", [])
                if not foods:
                    self.log_test("Example Meal", False, "No foods in example meal")
                    return False
                
                food_names = [food.get("name", "").lower() for food in foods]
                expected_foods = ["spaghetti", "meatballs"]
                
                found_expected = any(expected in " ".join(food_names) for expected in expected_foods)
                if not found_expected:
                    self.log_test("Example Meal", False, f"Expected foods not found. Got: {food_names}")
                    return False
                
                # If profile exists, verify insulin calculation
                if self.profile_created and "insulin_min" in data and "insulin_max" in data:
                    insulin_min = data.get("insulin_min", 0)
                    insulin_max = data.get("insulin_max", 0)
                    
                    if insulin_min <= 0 or insulin_max <= 0:
                        self.log_test("Example Meal", False, f"Invalid insulin range: {insulin_min}-{insulin_max}u")
                        return False
                    
                    if insulin_min > insulin_max:
                        self.log_test("Example Meal", False, f"Insulin min ({insulin_min}) > max ({insulin_max})")
                        return False
                
                self.log_test("Example Meal", True, f"Example meal with {carbs_min}-{carbs_max}g carbs", data)
                return True
            else:
                self.log_test("Example Meal", False, f"HTTP {response.status_code}: {response.text}")
                return False
                
        except Exception as e:
            self.log_test("Example Meal", False, f"Request failed: {str(e)}")
            return False
    
    def test_calculate_insulin(self):
        """Test POST /api/calculate-insulin endpoint"""
        try:
            # Test with different carb amounts
            test_cases = [
                {"total_carbs": 45.0, "current_glucose": None},
                {"total_carbs": 60.0, "current_glucose": 150.0},  # High glucose
                {"total_carbs": 30.0, "current_glucose": 100.0},  # Normal glucose
            ]
            
            for i, test_case in enumerate(test_cases):
                response = self.session.post(
                    f"{self.base_url}/calculate-insulin",
                    json=test_case,
                    timeout=10
                )
                
                if response.status_code == 200:
                    data = response.json()
                    
                    # Verify required fields
                    required_fields = ["insulin_min", "insulin_max", "carb_bolus_min", 
                                     "carb_bolus_max", "correction_bolus", "safety_cap_applied"]
                    
                    missing_fields = [field for field in required_fields if field not in data]
                    if missing_fields:
                        self.log_test(f"Calculate Insulin Case {i+1}", False, f"Missing fields: {missing_fields}")
                        continue
                    
                    # Verify insulin values are reasonable
                    insulin_min = data.get("insulin_min", 0)
                    insulin_max = data.get("insulin_max", 0)
                    
                    if insulin_min <= 0 or insulin_max <= 0:
                        self.log_test(f"Calculate Insulin Case {i+1}", False, f"Invalid insulin range: {insulin_min}-{insulin_max}u")
                        continue
                    
                    if insulin_min > insulin_max:
                        self.log_test(f"Calculate Insulin Case {i+1}", False, f"Insulin min > max: {insulin_min} > {insulin_max}")
                        continue
                    
                    # Verify safety cap is respected (max_bolus = 15.0)
                    if insulin_max > 15.0:
                        self.log_test(f"Calculate Insulin Case {i+1}", False, f"Insulin exceeds safety cap: {insulin_max}u > 15.0u")
                        continue
                    
                    # Verify correction bolus logic
                    correction_bolus = data.get("correction_bolus", 0)
                    current_glucose = test_case.get("current_glucose")
                    
                    if current_glucose and current_glucose > 120:  # Target glucose
                        if correction_bolus <= 0:
                            self.log_test(f"Calculate Insulin Case {i+1}", False, f"Expected correction bolus for glucose {current_glucose}, got {correction_bolus}")
                            continue
                    elif current_glucose and current_glucose <= 120:
                        if correction_bolus != 0:
                            self.log_test(f"Calculate Insulin Case {i+1}", False, f"Unexpected correction bolus for glucose {current_glucose}: {correction_bolus}")
                            continue
                    
                    self.log_test(f"Calculate Insulin Case {i+1}", True, 
                                f"Carbs: {test_case['total_carbs']}g, Insulin: {insulin_min}-{insulin_max}u")
                
                elif response.status_code == 400 and not self.profile_created:
                    self.log_test(f"Calculate Insulin Case {i+1}", True, "Profile required (expected)")
                else:
                    self.log_test(f"Calculate Insulin Case {i+1}", False, f"HTTP {response.status_code}: {response.text}")
                    
            return True
                
        except Exception as e:
            self.log_test("Calculate Insulin", False, f"Request failed: {str(e)}")
            return False
    
    def test_meal_logging(self):
        """Test POST /api/meals and GET /api/meals endpoints"""
        try:
            # First, create a meal log
            meal_data = {
                "meal_analysis_id": "test-meal-123",
                "foods": [
                    {"name": "Grilled Chicken", "portion": "6 oz", "carbs_min": 0, "carbs_max": 2, "confidence": 0.95},
                    {"name": "Brown Rice", "portion": "1 cup", "carbs_min": 40, "carbs_max": 45, "confidence": 0.9},
                    {"name": "Steamed Broccoli", "portion": "1 cup", "carbs_min": 5, "carbs_max": 8, "confidence": 0.85}
                ],
                "total_carbs": 50.0,
                "insulin_dose": 4.5,
                "current_glucose": 130.0,
                "notes": "Dinner meal test"
            }
            
            # Test POST /api/meals
            response = self.session.post(
                f"{self.base_url}/meals",
                json=meal_data,
                timeout=10
            )
            
            if response.status_code == 200:
                data = response.json()
                
                # Verify required fields
                required_fields = ["id", "meal_analysis_id", "foods", "total_carbs", 
                                 "insulin_dose", "confirmed_at"]
                
                missing_fields = [field for field in required_fields if field not in data]
                if missing_fields:
                    self.log_test("Log Meal", False, f"Missing fields: {missing_fields}")
                    return False
                
                # Verify data matches
                if data.get("total_carbs") != meal_data["total_carbs"]:
                    self.log_test("Log Meal", False, f"Total carbs mismatch: {data.get('total_carbs')} != {meal_data['total_carbs']}")
                    return False
                
                if data.get("insulin_dose") != meal_data["insulin_dose"]:
                    self.log_test("Log Meal", False, f"Insulin dose mismatch: {data.get('insulin_dose')} != {meal_data['insulin_dose']}")
                    return False
                
                meal_id = data.get("id")
                self.log_test("Log Meal", True, f"Meal logged with ID: {meal_id}")
                
                # Test GET /api/meals
                time.sleep(1)  # Brief delay to ensure meal is saved
                
                response = self.session.get(f"{self.base_url}/meals", timeout=10)
                
                if response.status_code == 200:
                    meals = response.json()
                    
                    if not isinstance(meals, list):
                        self.log_test("Get Meals", False, f"Expected list, got {type(meals)}")
                        return False
                    
                    # Find our test meal
                    test_meal = None
                    for meal in meals:
                        if meal.get("id") == meal_id:
                            test_meal = meal
                            break
                    
                    if test_meal:
                        self.log_test("Get Meals", True, f"Retrieved {len(meals)} meals including our test meal")
                        return True
                    else:
                        self.log_test("Get Meals", False, f"Test meal not found in {len(meals)} retrieved meals")
                        return False
                else:
                    self.log_test("Get Meals", False, f"HTTP {response.status_code}: {response.text}")
                    return False
            else:
                self.log_test("Log Meal", False, f"HTTP {response.status_code}: {response.text}")
                return False
                
        except Exception as e:
            self.log_test("Meal Logging", False, f"Request failed: {str(e)}")
            return False
    
    def test_analyze_meal_api(self):
        """Test POST /api/analyze-meal endpoint with a sample image"""
        try:
            # Create a small test image (1x1 pixel PNG in base64)
            # This is a minimal valid PNG image
            test_image_b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChAI9jU77zgAAAABJRU5ErkJggg=="
            
            request_data = {
                "image_base64": test_image_b64,
                "current_glucose": 125.0
            }
            
            response = self.session.post(
                f"{self.base_url}/analyze-meal",
                json=request_data,
                timeout=30  # Longer timeout for LLM API
            )
            
            if response.status_code == 200:
                data = response.json()
                
                # Verify required fields
                required_fields = ["id", "foods", "total_carbs_min", "total_carbs_max", 
                                 "confidence", "is_example"]
                
                missing_fields = [field for field in required_fields if field not in data]
                if missing_fields:
                    self.log_test("Analyze Meal API", False, f"Missing fields: {missing_fields}")
                    return False
                
                # Verify it's not marked as example
                if data.get("is_example"):
                    self.log_test("Analyze Meal API", False, "Real analysis should not be marked as example")
                    return False
                
                # Verify foods list exists
                foods = data.get("foods", [])
                if not isinstance(foods, list):
                    self.log_test("Analyze Meal API", False, f"Foods should be a list, got {type(foods)}")
                    return False
                
                # Verify carb values are reasonable
                carbs_min = data.get("total_carbs_min", 0)
                carbs_max = data.get("total_carbs_max", 0)
                
                if carbs_min < 0 or carbs_max < 0:
                    self.log_test("Analyze Meal API", False, f"Negative carb values: {carbs_min}, {carbs_max}")
                    return False
                
                if carbs_min > carbs_max:
                    self.log_test("Analyze Meal API", False, f"Carbs min > max: {carbs_min} > {carbs_max}")
                    return False
                
                # If profile exists, verify insulin calculation
                if self.profile_created and "insulin_min" in data:
                    insulin_min = data.get("insulin_min", 0)
                    insulin_max = data.get("insulin_max", 0)
                    
                    if insulin_min > insulin_max:
                        self.log_test("Analyze Meal API", False, f"Insulin min > max: {insulin_min} > {insulin_max}")
                        return False
                
                self.log_test("Analyze Meal API", True, f"Image analyzed: {carbs_min}-{carbs_max}g carbs, {len(foods)} foods")
                return True
                
            elif response.status_code == 500:
                # Check if it's an LLM API issue
                error_text = response.text.lower()
                if "emergent" in error_text or "llm" in error_text or "api" in error_text:
                    self.log_test("Analyze Meal API", False, f"LLM API integration issue: {response.text}")
                    return False
                else:
                    self.log_test("Analyze Meal API", False, f"Server error: {response.text}")
                    return False
            else:
                self.log_test("Analyze Meal API", False, f"HTTP {response.status_code}: {response.text}")
                return False
                
        except Exception as e:
            self.log_test("Analyze Meal API", False, f"Request failed: {str(e)}")
            return False
    
    def run_all_tests(self):
        """Run all backend tests in proper sequence"""
        print(f"🧪 Starting Sweet Snap Backend API Tests")
        print(f"📍 Base URL: {self.base_url}")
        print("=" * 60)
        
        # Test sequence - order matters for dependencies
        tests = [
            ("Health Check", self.test_health_check),
            ("Create Profile", self.test_create_profile),
            ("Get Profile", self.test_get_profile),
            ("Example Meal", self.test_example_meal),
            ("Calculate Insulin", self.test_calculate_insulin),
            ("Meal Logging", self.test_meal_logging),
            ("Analyze Meal API", self.test_analyze_meal_api),
        ]
        
        passed = 0
        total = len(tests)
        
        for test_name, test_func in tests:
            print(f"\n🔍 Running {test_name}...")
            try:
                if test_func():
                    passed += 1
            except Exception as e:
                self.log_test(test_name, False, f"Test execution failed: {str(e)}")
        
        print("\n" + "=" * 60)
        print(f"📊 Test Results: {passed}/{total} tests passed")
        
        # Summary of failures
        failures = [result for result in self.test_results if not result["success"]]
        if failures:
            print(f"\n❌ Failed Tests ({len(failures)}):")
            for failure in failures:
                print(f"  • {failure['test']}: {failure['details']}")
        
        return passed, total, failures

def main():
    """Main test execution"""
    tester = SweetSnapTester()
    passed, total, failures = tester.run_all_tests()
    
    # Return appropriate exit code
    if passed == total:
        print(f"\n🎉 All tests passed!")
        return 0
    else:
        print(f"\n⚠️  {total - passed} test(s) failed")
        return 1

if __name__ == "__main__":
    exit(main())