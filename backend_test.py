#!/usr/bin/env python3
"""
SweetSnap Backend API Testing Suite
Tests all available backend endpoints for the diabetes companion app
"""

import requests
import json
import base64
import time
from datetime import datetime, timedelta
from typing import Dict, List, Any
import uuid

# Configuration
BASE_URL = "https://sweettrack-3.preview.emergentagent.com/api"
HEADERS = {"Content-Type": "application/json"}

class BackendTester:
    def __init__(self):
        self.base_url = BASE_URL
        self.headers = HEADERS
        self.test_results = []
        self.profile_id = None
        self.meal_id = None
        self.analysis_id = None
        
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
                response = requests.post(url, headers=self.headers, json=data, timeout=30)
            elif method == "PUT":
                response = requests.put(url, headers=self.headers, json=data, timeout=30)
            elif method == "DELETE":
                response = requests.delete(url, headers=self.headers, timeout=30)
            else:
                raise ValueError(f"Unsupported method: {method}")
            return response
        except requests.exceptions.RequestException as e:
            print(f"Request failed: {e}")
            return None

    def test_health_endpoints(self):
        """Test basic health and info endpoints"""
        print("\n=== Testing Health & Info Endpoints ===")
        
        # Test root endpoint
        response = self.make_request("GET", "/")
        if response and response.status_code == 200:
            data = response.json()
            if "Sweet Snap API" in data.get("message", ""):
                self.log_result("/", "GET", "PASS", "Root endpoint working", data)
            else:
                self.log_result("/", "GET", "FAIL", "Unexpected response format", data)
        else:
            self.log_result("/", "GET", "FAIL", f"Status: {response.status_code if response else 'No response'}")

        # Test health endpoint
        response = self.make_request("GET", "/health")
        if response and response.status_code == 200:
            data = response.json()
            if data.get("status") == "healthy":
                self.log_result("/health", "GET", "PASS", "Health check working", data)
            else:
                self.log_result("/health", "GET", "FAIL", "Health status not healthy", data)
        else:
            self.log_result("/health", "GET", "FAIL", f"Status: {response.status_code if response else 'No response'}")

        # Test categories endpoint
        response = self.make_request("GET", "/categories")
        if response and response.status_code == 200:
            data = response.json()
            if isinstance(data, dict) and "fruit" in data:
                self.log_result("/categories", "GET", "PASS", f"Found {len(data)} food categories", data)
            else:
                self.log_result("/categories", "GET", "FAIL", "Categories format incorrect", data)
        else:
            self.log_result("/categories", "GET", "FAIL", f"Status: {response.status_code if response else 'No response'}")

    def test_profile_endpoints(self):
        """Test profile creation and retrieval"""
        print("\n=== Testing Profile Endpoints ===")
        
        # Test GET profile (should be empty initially)
        response = self.make_request("GET", "/profile")
        if response and response.status_code == 200:
            if response.json() is None:
                self.log_result("/profile", "GET", "PASS", "No profile exists initially")
            else:
                self.log_result("/profile", "GET", "PASS", "Profile exists", response.json())
        else:
            self.log_result("/profile", "GET", "FAIL", f"Status: {response.status_code if response else 'No response'}")

        # Test POST profile (create)
        profile_data = {
            "insulin_to_carb_ratio": 10.0,
            "correction_factor": 50.0,
            "target_glucose": 100.0,
            "max_bolus": 15.0,
            "active_insulin_duration": 4.0,
            "insulin_type": "rapid_acting",
            "cgm_connected": False,
            "glp1_enabled": False,
            "locale": "en"
        }
        
        response = self.make_request("POST", "/profile", profile_data)
        if response and response.status_code == 200:
            data = response.json()
            if data.get("insulin_to_carb_ratio") == 10.0:
                self.profile_id = data.get("id")
                self.log_result("/profile", "POST", "PASS", "Profile created successfully", data)
            else:
                self.log_result("/profile", "POST", "FAIL", "Profile data incorrect", data)
        else:
            self.log_result("/profile", "POST", "FAIL", f"Status: {response.status_code if response else 'No response'}")

        # Test GET profile again (should exist now)
        response = self.make_request("GET", "/profile")
        if response and response.status_code == 200:
            data = response.json()
            if data and data.get("insulin_to_carb_ratio") == 10.0:
                self.log_result("/profile", "GET", "PASS", "Profile retrieved after creation", data)
            else:
                self.log_result("/profile", "GET", "FAIL", "Profile not found after creation", data)
        else:
            self.log_result("/profile", "GET", "FAIL", f"Status: {response.status_code if response else 'No response'}")

    def test_meal_analysis_endpoints(self):
        """Test meal analysis functionality"""
        print("\n=== Testing Meal Analysis Endpoints ===")
        
        # Test example meal endpoint
        response = self.make_request("GET", "/example-meal")
        if response and response.status_code == 200:
            data = response.json()
            if data.get("is_example") and "foods" in data:
                self.log_result("/example-meal", "GET", "PASS", f"Example meal with {len(data['foods'])} foods", data)
            else:
                self.log_result("/example-meal", "GET", "FAIL", "Example meal format incorrect", data)
        else:
            self.log_result("/example-meal", "GET", "FAIL", f"Status: {response.status_code if response else 'No response'}")

        # Test analyze-meal endpoint with mock image
        # Create a simple base64 encoded test image (1x1 pixel PNG)
        test_image_b64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChAI9jU77mgAAAABJRU5ErkJggg=="
        
        meal_analysis_data = {
            "image_base64": test_image_b64,
            "text_description": "grilled chicken salad with olive oil dressing",
            "current_glucose": 120.0,
            "is_evening": False,
            "is_empty_stomach": False
        }
        
        response = self.make_request("POST", "/analyze-meal", meal_analysis_data)
        if response and response.status_code == 200:
            data = response.json()
            if "foods" in data and "total_carbs_min" in data:
                self.analysis_id = data.get("id")
                self.log_result("/analyze-meal", "POST", "PASS", f"Meal analyzed: {data.get('total_carbs_min', 0)}-{data.get('total_carbs_max', 0)}g carbs", data)
            else:
                self.log_result("/analyze-meal", "POST", "FAIL", "Analysis response format incorrect", data)
        else:
            self.log_result("/analyze-meal", "POST", "FAIL", f"Status: {response.status_code if response else 'No response'}")

        # Test calculate-insulin endpoint
        insulin_calc_data = {
            "total_carbs": 45.0,
            "current_glucose": 150.0
        }
        
        response = self.make_request("POST", "/calculate-insulin", insulin_calc_data)
        if response and response.status_code == 200:
            data = response.json()
            if "insulin_min" in data and "insulin_max" in data:
                self.log_result("/calculate-insulin", "POST", "PASS", f"Insulin calculated: {data.get('insulin_min', 0)}-{data.get('insulin_max', 0)} units", data)
            else:
                self.log_result("/calculate-insulin", "POST", "FAIL", "Insulin calculation format incorrect", data)
        else:
            self.log_result("/calculate-insulin", "POST", "FAIL", f"Status: {response.status_code if response else 'No response'}")

    def test_meal_logging_endpoints(self):
        """Test meal logging functionality"""
        print("\n=== Testing Meal Logging Endpoints ===")
        
        # Test POST meals (log meal)
        if self.analysis_id:
            meal_log_data = {
                "meal_analysis_id": self.analysis_id,
                "foods": [
                    {
                        "name": "Grilled Chicken Salad",
                        "canonical_name": "chicken_salad",
                        "category": "mixed_meal",
                        "portion": "1 serving",
                        "carbs": 25.0
                    }
                ],
                "total_carbs": 25.0,
                "insulin_dose": 2.5,
                "current_glucose": 120.0,
                "notes": "Test meal log",
                "is_evening": False,
                "is_empty_stomach": False
            }
            
            response = self.make_request("POST", "/meals", meal_log_data)
            if response and response.status_code == 200:
                data = response.json()
                if data.get("id") and data.get("total_carbs") == 25.0:
                    self.meal_id = data.get("id")
                    self.log_result("/meals", "POST", "PASS", "Meal logged successfully", data)
                else:
                    self.log_result("/meals", "POST", "FAIL", "Meal log format incorrect", data)
            else:
                self.log_result("/meals", "POST", "FAIL", f"Status: {response.status_code if response else 'No response'}")
        else:
            self.log_result("/meals", "POST", "SKIP", "No analysis_id available")

        # Test GET meals (meal history)
        response = self.make_request("GET", "/meals", params={"limit": 10})
        if response and response.status_code == 200:
            data = response.json()
            if isinstance(data, list):
                self.log_result("/meals", "GET", "PASS", f"Retrieved {len(data)} meals", data)
            else:
                self.log_result("/meals", "GET", "FAIL", "Meals list format incorrect", data)
        else:
            self.log_result("/meals", "GET", "FAIL", f"Status: {response.status_code if response else 'No response'}")

        # Test GET specific meal
        if self.meal_id:
            response = self.make_request("GET", f"/meals/{self.meal_id}")
            if response and response.status_code == 200:
                data = response.json()
                if data.get("id") == self.meal_id:
                    self.log_result(f"/meals/{self.meal_id}", "GET", "PASS", "Specific meal retrieved", data)
                else:
                    self.log_result(f"/meals/{self.meal_id}", "GET", "FAIL", "Meal ID mismatch", data)
            else:
                self.log_result(f"/meals/{self.meal_id}", "GET", "FAIL", f"Status: {response.status_code if response else 'No response'}")
        else:
            self.log_result("/meals/{meal_id}", "GET", "SKIP", "No meal_id available")

    def test_home_dashboard_endpoints(self):
        """Test home and dashboard endpoints"""
        print("\n=== Testing Home & Dashboard Endpoints ===")
        
        # Test home overview
        response = self.make_request("GET", "/home/overview")
        if response and response.status_code == 200:
            data = response.json()
            if "total_carbs_today" in data and "meals_logged_today" in data:
                self.log_result("/home/overview", "GET", "PASS", f"Overview: {data.get('meals_logged_today', 0)} meals, {data.get('total_carbs_today', 0)}g carbs", data)
            else:
                self.log_result("/home/overview", "GET", "FAIL", "Overview format incorrect", data)
        else:
            self.log_result("/home/overview", "GET", "FAIL", f"Status: {response.status_code if response else 'No response'}")

    def test_insights_endpoints(self):
        """Test insights and analytics endpoints"""
        print("\n=== Testing Insights Endpoints ===")
        
        # Test daily insights
        response = self.make_request("GET", "/insights/daily", params={"days": 7})
        if response and response.status_code == 200:
            data = response.json()
            if "days" in data and "data" in data:
                self.log_result("/insights/daily", "GET", "PASS", f"Daily insights for {data.get('days', 0)} days", data)
            else:
                self.log_result("/insights/daily", "GET", "FAIL", "Daily insights format incorrect", data)
        else:
            self.log_result("/insights/daily", "GET", "FAIL", f"Status: {response.status_code if response else 'No response'}")

        # Test trends
        response = self.make_request("GET", "/insights/trends")
        if response and response.status_code == 200:
            data = response.json()
            if "insights" in data:
                self.log_result("/insights/trends", "GET", "PASS", f"Found {len(data.get('insights', []))} trend insights", data)
            else:
                self.log_result("/insights/trends", "GET", "FAIL", "Trends format incorrect", data)
        else:
            self.log_result("/insights/trends", "GET", "FAIL", f"Status: {response.status_code if response else 'No response'}")

        # Test time-in-range
        response = self.make_request("GET", "/insights/time-in-range", params={"days": 7})
        if response and response.status_code == 200:
            data = response.json()
            if "has_data" in data:
                self.log_result("/insights/time-in-range", "GET", "PASS", f"Time in range data available: {data.get('has_data', False)}", data)
            else:
                self.log_result("/insights/time-in-range", "GET", "FAIL", "Time in range format incorrect", data)
        else:
            self.log_result("/insights/time-in-range", "GET", "FAIL", f"Status: {response.status_code if response else 'No response'}")

    def test_cgm_endpoints(self):
        """Test CGM integration endpoints"""
        print("\n=== Testing CGM Endpoints ===")
        
        # Test generate mock CGM data
        response = self.make_request("POST", "/cgm/generate-mock", params={"hours": 24})
        if response and response.status_code == 200:
            data = response.json()
            if "generated" in data and data.get("generated", 0) > 0:
                self.log_result("/cgm/generate-mock", "POST", "PASS", f"Generated {data.get('generated', 0)} CGM readings", data)
            else:
                self.log_result("/cgm/generate-mock", "POST", "FAIL", "No CGM data generated", data)
        else:
            self.log_result("/cgm/generate-mock", "POST", "FAIL", f"Status: {response.status_code if response else 'No response'}")

        # Test get CGM readings
        response = self.make_request("GET", "/cgm/readings", params={"hours": 24})
        if response and response.status_code == 200:
            data = response.json()
            if isinstance(data, list):
                self.log_result("/cgm/readings", "GET", "PASS", f"Retrieved {len(data)} CGM readings", data)
            else:
                self.log_result("/cgm/readings", "GET", "FAIL", "CGM readings format incorrect", data)
        else:
            self.log_result("/cgm/readings", "GET", "FAIL", f"Status: {response.status_code if response else 'No response'}")

        # Test get latest CGM reading
        response = self.make_request("GET", "/cgm/latest")
        if response and response.status_code == 200:
            data = response.json()
            if data and "value" in data:
                self.log_result("/cgm/latest", "GET", "PASS", f"Latest CGM: {data.get('value', 0)} mg/dL", data)
            elif data is None:
                self.log_result("/cgm/latest", "GET", "PASS", "No CGM data available", data)
            else:
                self.log_result("/cgm/latest", "GET", "FAIL", "Latest CGM format incorrect", data)
        else:
            self.log_result("/cgm/latest", "GET", "FAIL", f"Status: {response.status_code if response else 'No response'}")

        # Test add single CGM reading
        cgm_reading_data = {
            "value": 125.0,
            "timestamp": datetime.utcnow().isoformat(),
            "trend": "stable",
            "source": "test"
        }
        
        response = self.make_request("POST", "/cgm/readings", cgm_reading_data)
        if response and response.status_code == 200:
            data = response.json()
            if data.get("value") == 125.0:
                self.log_result("/cgm/readings", "POST", "PASS", "CGM reading added successfully", data)
            else:
                self.log_result("/cgm/readings", "POST", "FAIL", "CGM reading format incorrect", data)
        else:
            self.log_result("/cgm/readings", "POST", "FAIL", f"Status: {response.status_code if response else 'No response'}")

    def test_chat_endpoints(self):
        """Test AI coach chat endpoints"""
        print("\n=== Testing Chat Endpoints ===")
        
        # Test chat endpoint
        chat_data = {
            "message": "What should I know about evening meals?",
            "session_id": str(uuid.uuid4())
        }
        
        response = self.make_request("POST", "/chat", chat_data)
        if response and response.status_code == 200:
            data = response.json()
            if "response" in data and data.get("response"):
                self.log_result("/chat", "POST", "PASS", f"Chat response received: {len(data.get('response', ''))} chars", data)
            else:
                self.log_result("/chat", "POST", "FAIL", "Chat response format incorrect", data)
        else:
            self.log_result("/chat", "POST", "FAIL", f"Status: {response.status_code if response else 'No response'}")

    def test_explore_endpoints(self):
        """Test explore content endpoints"""
        print("\n=== Testing Explore Content Endpoints ===")
        
        # Test articles endpoint
        response = self.make_request("GET", "/explore/articles")
        if response and response.status_code == 200:
            data = response.json()
            if "articles" in data and isinstance(data["articles"], list) and len(data["articles"]) > 0:
                self.log_result("/explore/articles", "GET", "PASS", f"Found {len(data['articles'])} articles", data)
            else:
                self.log_result("/explore/articles", "GET", "FAIL", "Articles format incorrect or empty", data)
        else:
            self.log_result("/explore/articles", "GET", "FAIL", f"Status: {response.status_code if response else 'No response'}")

        # Test tutorials endpoint
        response = self.make_request("GET", "/explore/tutorials")
        if response and response.status_code == 200:
            data = response.json()
            if "tutorials" in data and isinstance(data["tutorials"], list) and len(data["tutorials"]) > 0:
                self.log_result("/explore/tutorials", "GET", "PASS", f"Found {len(data['tutorials'])} tutorials", data)
            else:
                self.log_result("/explore/tutorials", "GET", "FAIL", "Tutorials format incorrect or empty", data)
        else:
            self.log_result("/explore/tutorials", "GET", "FAIL", f"Status: {response.status_code if response else 'No response'}")

        # Test personalized content endpoint
        response = self.make_request("GET", "/explore/personalized")
        if response and response.status_code == 200:
            data = response.json()
            if "suggestions" in data and isinstance(data["suggestions"], list):
                self.log_result("/explore/personalized", "GET", "PASS", f"Personalized content: {len(data.get('suggestions', []))} suggestions", data)
            else:
                self.log_result("/explore/personalized", "GET", "FAIL", "Personalized content format incorrect", data)
        else:
            self.log_result("/explore/personalized", "GET", "FAIL", f"Status: {response.status_code if response else 'No response'}")

    def test_partner_endpoints(self):
        """Test partner mode endpoints"""
        print("\n=== Testing Partner Mode Endpoints ===")
        
        # Test generate partner code
        response = self.make_request("POST", "/partner/generate-code")
        if response and response.status_code == 200:
            data = response.json()
            if "code" in data and len(data.get("code", "")) == 6:
                partner_code = data.get("code")
                self.log_result("/partner/generate-code", "POST", "PASS", f"Generated partner code: {partner_code}", data)
                
                # Test validate partner code (correct endpoint name)
                verify_data = {"code": partner_code}
                verify_response = self.make_request("POST", "/partner/validate-code", verify_data)
                if verify_response and verify_response.status_code == 200:
                    verify_result = verify_response.json()
                    if verify_result.get("valid"):
                        self.log_result("/partner/validate-code", "POST", "PASS", "Partner code validated successfully", verify_result)
                    else:
                        self.log_result("/partner/validate-code", "POST", "FAIL", "Partner code validation failed", verify_result)
                else:
                    self.log_result("/partner/validate-code", "POST", "FAIL", f"Status: {verify_response.status_code if verify_response else 'No response'}")
            else:
                self.log_result("/partner/generate-code", "POST", "FAIL", "Partner code format incorrect", data)
        else:
            self.log_result("/partner/generate-code", "POST", "FAIL", f"Status: {response.status_code if response else 'No response'}")

    def test_missing_endpoints(self):
        """Test for endpoints mentioned in review request but not implemented"""
        print("\n=== Testing Missing Endpoints (Expected to Fail) ===")
        
        missing_endpoints = [
            ("POST", "/auth/session", "Authentication session endpoint"),
            ("GET", "/auth/me", "Get current user endpoint"),
            ("PUT", "/auth/user", "Update user endpoint"),
            ("POST", "/auth/logout", "Logout endpoint"),
            ("POST", "/log-meal", "Log meal endpoint (different from /meals)"),
            ("GET", "/meals/history", "Meal history endpoint (different from /meals)"),
            ("DELETE", "/meals/{meal_id}", "Delete meal endpoint"),
            ("GET", "/progress", "Progress endpoint (different from /home/overview)")
        ]
        
        for method, endpoint, description in missing_endpoints:
            test_data = {} if method in ["POST", "PUT"] else None
            response = self.make_request(method, endpoint, test_data)
            if response and response.status_code == 404:
                self.log_result(endpoint, method, "EXPECTED_MISSING", f"{description} - Not implemented (404)")
            elif response and response.status_code != 404:
                self.log_result(endpoint, method, "UNEXPECTED", f"{description} - Unexpected response: {response.status_code}")
            else:
                self.log_result(endpoint, method, "EXPECTED_MISSING", f"{description} - No response (likely not implemented)")

    def run_all_tests(self):
        """Run all backend tests"""
        print("🧪 Starting SweetSnap Backend API Testing Suite")
        print(f"🔗 Testing against: {self.base_url}")
        print("=" * 60)
        
        start_time = time.time()
        
        # Run all test suites
        self.test_health_endpoints()
        self.test_profile_endpoints()
        self.test_meal_analysis_endpoints()
        self.test_meal_logging_endpoints()
        self.test_home_dashboard_endpoints()
        self.test_insights_endpoints()
        self.test_cgm_endpoints()
        self.test_chat_endpoints()
        self.test_explore_endpoints()
        self.test_partner_endpoints()
        self.test_missing_endpoints()
        
        end_time = time.time()
        duration = end_time - start_time
        
        # Generate summary
        self.generate_summary(duration)

    def generate_summary(self, duration: float):
        """Generate test summary"""
        print("\n" + "=" * 60)
        print("📊 TEST SUMMARY")
        print("=" * 60)
        
        passed = len([r for r in self.test_results if r["status"] == "PASS"])
        failed = len([r for r in self.test_results if r["status"] == "FAIL"])
        skipped = len([r for r in self.test_results if r["status"] == "SKIP"])
        expected_missing = len([r for r in self.test_results if r["status"] == "EXPECTED_MISSING"])
        
        print(f"✅ PASSED: {passed}")
        print(f"❌ FAILED: {failed}")
        print(f"⏭️  SKIPPED: {skipped}")
        print(f"🔍 EXPECTED MISSING: {expected_missing}")
        print(f"⏱️  Duration: {duration:.2f} seconds")
        
        if failed > 0:
            print(f"\n❌ FAILED TESTS:")
            for result in self.test_results:
                if result["status"] == "FAIL":
                    print(f"   • {result['method']} {result['endpoint']}: {result['details']}")
        
        print(f"\n📈 Success Rate: {(passed / (passed + failed) * 100):.1f}%" if (passed + failed) > 0 else "N/A")
        
        # Save detailed results to file
        with open("/app/backend_test_results.json", "w") as f:
            json.dump({
                "summary": {
                    "passed": passed,
                    "failed": failed,
                    "skipped": skipped,
                    "expected_missing": expected_missing,
                    "duration": duration,
                    "success_rate": (passed / (passed + failed) * 100) if (passed + failed) > 0 else 0
                },
                "results": self.test_results
            }, f, indent=2, default=str)
        
        print(f"\n💾 Detailed results saved to: /app/backend_test_results.json")

if __name__ == "__main__":
    tester = BackendTester()
    tester.run_all_tests()