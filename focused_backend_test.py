#!/usr/bin/env python3
"""
SweetSnap Backend API Testing - Review Request Focus
Tests the specific critical endpoints mentioned in the review request
"""

import requests
import json
import base64
import time
from datetime import datetime
from typing import Dict, Any

# Configuration
BASE_URL = "https://sweet-snap-metabolic.preview.emergentagent.com/api"
HEADERS = {"Content-Type": "application/json"}

class FocusedBackendTester:
    def __init__(self):
        self.base_url = BASE_URL
        self.headers = HEADERS
        self.test_results = []
        
    def log_result(self, endpoint: str, method: str, status: str, details: str = "", response_data: Any = None):
        """Log test result"""
        result = {
            "endpoint": endpoint,
            "method": method,
            "status": status,
            "details": details,
            "timestamp": datetime.now().isoformat(),
            "response_data": response_data
        }
        self.test_results.append(result)
        status_icon = "✅" if status == "PASS" else "❌" if status == "FAIL" else "⚠️"
        print(f"{status_icon} {method} {endpoint} - {status}: {details}")

    def make_request(self, method: str, endpoint: str, data: Dict = None, params: Dict = None) -> requests.Response:
        """Make HTTP request with error handling"""
        url = f"{self.base_url}{endpoint}"
        try:
            if method == "GET":
                response = requests.get(url, headers=self.headers, params=params, timeout=30)
            elif method == "POST":
                response = requests.post(url, headers=self.headers, json=data, params=params, timeout=30)
            else:
                raise ValueError(f"Unsupported method: {method}")
            return response
        except requests.exceptions.RequestException as e:
            print(f"Request failed: {e}")
            return None

    def test_critical_endpoints(self):
        """Test the specific endpoints mentioned in review request"""
        print("🧪 Testing Critical Backend API Endpoints for SweetSnap")
        print(f"🔗 Testing against: {self.base_url}")
        print("=" * 60)
        
        # 1. GET /api/health - Health check
        print("\n1. Testing Health Check Endpoint")
        response = self.make_request("GET", "/health")
        if response and response.status_code == 200:
            try:
                data = response.json()
                if data.get("status") == "healthy":
                    self.log_result("/health", "GET", "PASS", f"Health check OK - Status: {data.get('status')}", data)
                else:
                    self.log_result("/health", "GET", "FAIL", f"Health status not healthy: {data.get('status')}", data)
            except json.JSONDecodeError:
                self.log_result("/health", "GET", "FAIL", "Invalid JSON response", response.text)
        else:
            self.log_result("/health", "GET", "FAIL", f"Status: {response.status_code if response else 'No response'}")

        # 2. GET /api/profile - Profile retrieval
        print("\n2. Testing Profile Retrieval Endpoint")
        response = self.make_request("GET", "/profile")
        if response and response.status_code == 200:
            try:
                data = response.json()
                self.log_result("/profile", "GET", "PASS", f"Profile endpoint working - Data: {type(data).__name__}", data)
            except json.JSONDecodeError:
                self.log_result("/profile", "GET", "FAIL", "Invalid JSON response", response.text)
        else:
            self.log_result("/profile", "GET", "FAIL", f"Status: {response.status_code if response else 'No response'}")

        # 3. GET /api/example-meal - Example meal (should return foods with carbs)
        print("\n3. Testing Example Meal Endpoint")
        response = self.make_request("GET", "/example-meal")
        if response and response.status_code == 200:
            try:
                data = response.json()
                if "foods" in data and isinstance(data["foods"], list) and len(data["foods"]) > 0:
                    # Check for carbs_min/carbs_max fields (correct format)
                    has_carbs = any(food.get("carbs_min", 0) > 0 or food.get("carbs_max", 0) > 0 for food in data["foods"])
                    if has_carbs:
                        total_carbs = data.get("total_carbs_min", 0)
                        self.log_result("/example-meal", "GET", "PASS", f"Example meal with {len(data['foods'])} foods, {total_carbs}+ carbs", data)
                    else:
                        self.log_result("/example-meal", "GET", "FAIL", "Example meal foods have no carbs", data)
                else:
                    self.log_result("/example-meal", "GET", "FAIL", "No foods found in example meal", data)
            except json.JSONDecodeError:
                self.log_result("/example-meal", "GET", "FAIL", "Invalid JSON response", response.text)
        else:
            self.log_result("/example-meal", "GET", "FAIL", f"Status: {response.status_code if response else 'No response'}")

        # 4. POST /api/analyze-meal - Meal analysis
        print("\n4. Testing Meal Analysis Endpoint")
        # Create a simple base64 encoded test image (1x1 pixel PNG)
        test_image_b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChAI9jU77mgAAAABJRU5ErkJggg=="
        
        meal_analysis_data = {
            "image_base64": test_image_b64,
            "text_description": "test meal",
            "current_glucose": None
        }
        
        response = self.make_request("POST", "/analyze-meal", meal_analysis_data)
        if response and response.status_code == 200:
            try:
                data = response.json()
                if "foods" in data or "total_carbs_min" in data:
                    self.log_result("/analyze-meal", "POST", "PASS", f"Meal analysis successful - Response contains expected fields", data)
                else:
                    self.log_result("/analyze-meal", "POST", "FAIL", "Meal analysis response missing expected fields", data)
            except json.JSONDecodeError:
                self.log_result("/analyze-meal", "POST", "FAIL", "Invalid JSON response", response.text)
        else:
            self.log_result("/analyze-meal", "POST", "FAIL", f"Status: {response.status_code if response else 'No response'}")

        # 5. GET /api/home/overview - Home screen data
        print("\n5. Testing Home Overview Endpoint")
        response = self.make_request("GET", "/home/overview")
        if response and response.status_code == 200:
            try:
                data = response.json()
                expected_fields = ["total_carbs_today", "meals_logged_today"]
                has_expected = any(field in data for field in expected_fields)
                if has_expected:
                    self.log_result("/home/overview", "GET", "PASS", f"Home overview working - Contains expected dashboard data", data)
                else:
                    self.log_result("/home/overview", "GET", "FAIL", "Home overview missing expected fields", data)
            except json.JSONDecodeError:
                self.log_result("/home/overview", "GET", "FAIL", "Invalid JSON response", response.text)
        else:
            self.log_result("/home/overview", "GET", "FAIL", f"Status: {response.status_code if response else 'No response'}")

        # 6. GET /api/body-stats - Body stats
        print("\n6. Testing Body Stats Endpoint")
        response = self.make_request("GET", "/body-stats")
        if response and response.status_code == 200:
            try:
                data = response.json()
                self.log_result("/body-stats", "GET", "PASS", f"Body stats endpoint working", data)
            except json.JSONDecodeError:
                self.log_result("/body-stats", "GET", "FAIL", "Invalid JSON response", response.text)
        else:
            self.log_result("/body-stats", "GET", "FAIL", f"Status: {response.status_code if response else 'No response'}")

        # 7. POST /api/meals - Log a meal
        print("\n7. Testing Meal Logging Endpoint")
        # First, get a meal analysis ID by analyzing a meal
        test_image_b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChAI9jU77mgAAAABJRU5ErkJggg=="
        analysis_data = {
            "image_base64": test_image_b64,
            "text_description": "test meal for logging",
            "current_glucose": 120
        }
        
        analysis_response = self.make_request("POST", "/analyze-meal", analysis_data)
        if analysis_response and analysis_response.status_code == 200:
            try:
                analysis_result = analysis_response.json()
                meal_analysis_id = analysis_result.get("id")
                
                if meal_analysis_id:
                    # Now log the meal with the correct format
                    meal_log_data = {
                        "meal_analysis_id": meal_analysis_id,
                        "foods": [{"name": "test", "carbs": 30}],
                        "total_carbs": 30,
                        "insulin_dose": 3,
                        "current_glucose": 120,
                        "notes": "Test meal log",
                        "is_evening": False,
                        "is_empty_stomach": False
                    }
                    
                    response = self.make_request("POST", "/meals", meal_log_data)
                    if response and response.status_code == 200:
                        try:
                            data = response.json()
                            if "id" in data or "total_carbs" in data:
                                self.log_result("/meals", "POST", "PASS", f"Meal logging successful with analysis_id", data)
                            else:
                                self.log_result("/meals", "POST", "FAIL", "Meal logging response missing expected fields", data)
                        except json.JSONDecodeError:
                            self.log_result("/meals", "POST", "FAIL", "Invalid JSON response", response.text)
                    else:
                        self.log_result("/meals", "POST", "FAIL", f"Status: {response.status_code if response else 'No response'}")
                else:
                    self.log_result("/meals", "POST", "FAIL", "No meal_analysis_id from analyze-meal endpoint")
            except json.JSONDecodeError:
                self.log_result("/meals", "POST", "FAIL", "Invalid JSON from analyze-meal endpoint")
        else:
            self.log_result("/meals", "POST", "FAIL", "Could not get meal_analysis_id from analyze-meal endpoint")

        # 8. GET /api/progress - Progress data
        print("\n8. Testing Progress Endpoint")
        response = self.make_request("GET", "/progress")
        if response and response.status_code == 200:
            try:
                data = response.json()
                self.log_result("/progress", "GET", "PASS", f"Progress endpoint working", data)
            except json.JSONDecodeError:
                self.log_result("/progress", "GET", "FAIL", "Invalid JSON response", response.text)
        else:
            self.log_result("/progress", "GET", "FAIL", f"Status: {response.status_code if response else 'No response'}")

    def generate_summary(self):
        """Generate test summary"""
        print("\n" + "=" * 60)
        print("📊 CRITICAL ENDPOINTS TEST SUMMARY")
        print("=" * 60)
        
        passed = len([r for r in self.test_results if r["status"] == "PASS"])
        failed = len([r for r in self.test_results if r["status"] == "FAIL"])
        total = len(self.test_results)
        
        print(f"✅ PASSED: {passed}/{total}")
        print(f"❌ FAILED: {failed}/{total}")
        
        if failed > 0:
            print(f"\n❌ FAILED TESTS:")
            for result in self.test_results:
                if result["status"] == "FAIL":
                    print(f"   • {result['method']} {result['endpoint']}: {result['details']}")
        
        success_rate = (passed / total * 100) if total > 0 else 0
        print(f"\n📈 Success Rate: {success_rate:.1f}%")
        
        return passed, failed, success_rate

    def run_tests(self):
        """Run the focused tests"""
        start_time = time.time()
        self.test_critical_endpoints()
        end_time = time.time()
        duration = end_time - start_time
        
        passed, failed, success_rate = self.generate_summary()
        print(f"⏱️  Duration: {duration:.2f} seconds")
        
        return {
            "passed": passed,
            "failed": failed,
            "success_rate": success_rate,
            "duration": duration,
            "results": self.test_results
        }

if __name__ == "__main__":
    tester = FocusedBackendTester()
    tester.run_tests()