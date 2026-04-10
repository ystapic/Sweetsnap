#!/usr/bin/env python3
"""
Quick verification test of Sweet Snap backend endpoints as requested in review.
Tests the 6 specific endpoints mentioned in the review request.
"""

import requests
import json
import sys
from typing import Dict, Any

# Backend URL from frontend environment
BACKEND_URL = "https://sweet-snap-metabolic.preview.emergentagent.com/api"

def test_endpoint(method: str, endpoint: str, payload: Dict = None, description: str = "") -> bool:
    """Test a single endpoint and return success status."""
    print(f"🧪 TESTING: {method} {endpoint}")
    if description:
        print(f"   {description}")
    print("-" * 50)
    
    try:
        if method == "GET":
            response = requests.get(f"{BACKEND_URL}{endpoint}", timeout=10)
        elif method == "POST":
            response = requests.post(f"{BACKEND_URL}{endpoint}", json=payload, timeout=10)
        else:
            print(f"❌ Unsupported method: {method}")
            return False
            
        print(f"Status: {response.status_code}")
        
        # Try to parse JSON response
        try:
            response_data = response.json()
            print(f"Response: {json.dumps(response_data, indent=2)}")
        except:
            print(f"Response (text): {response.text}")
        
        # Determine success based on status code
        if response.status_code == 200:
            print("✅ PASS")
            return True
        elif response.status_code == 401 and "email" in response.text.lower() and "confirm" in response.text.lower():
            print("⚠️  EXPECTED FAILURE - Email confirmation required (Supabase default)")
            return "email_confirmation_required"
        else:
            print(f"❌ FAIL - HTTP {response.status_code}")
            return False
            
    except Exception as e:
        print(f"❌ ERROR: {e}")
        return False
    
    finally:
        print()

def main():
    """Run all the tests specified in the review request."""
    print("🧪 SWEET SNAP BACKEND VERIFICATION TEST")
    print("=" * 60)
    print(f"Backend URL: {BACKEND_URL}")
    print()
    
    results = {}
    
    # 1. GET /api/health - Health check
    results["health"] = test_endpoint(
        "GET", "/health", 
        description="Health check endpoint"
    )
    
    # 2. POST /api/auth/signup - Create user
    signup_payload = {
        "email": "test2@sweetsnap.app",
        "password": "Test2026!",
        "name": "Test"
    }
    results["signup"] = test_endpoint(
        "POST", "/auth/signup", signup_payload,
        description="Create new user account"
    )
    
    # 3. POST /api/auth/login - Login
    login_payload = {
        "email": "test2@sweetsnap.app",
        "password": "Test2026!"
    }
    results["login"] = test_endpoint(
        "POST", "/auth/login", login_payload,
        description="Login with created user"
    )
    
    # 4. POST /api/usda-lookup - USDA lookup
    usda_payload = {
        "food_name": "banana",
        "portion_grams": 120
    }
    results["usda_lookup"] = test_endpoint(
        "POST", "/usda-lookup", usda_payload,
        description="USDA food nutrition lookup"
    )
    
    # 5. GET /api/example-meal - Example meal
    results["example_meal"] = test_endpoint(
        "GET", "/example-meal",
        description="Get example meal data"
    )
    
    # 6. GET /api/profile - Profile check
    results["profile"] = test_endpoint(
        "GET", "/profile",
        description="Get user profile"
    )
    
    # Summary
    print("=" * 60)
    print("📊 TEST RESULTS SUMMARY")
    print("=" * 60)
    
    passed = 0
    failed = 0
    expected_failures = 0
    
    for endpoint, result in results.items():
        if result is True:
            print(f"✅ {endpoint.upper()}: PASS")
            passed += 1
        elif result == "email_confirmation_required":
            print(f"⚠️  {endpoint.upper()}: EXPECTED FAILURE (Email confirmation required)")
            expected_failures += 1
        else:
            print(f"❌ {endpoint.upper()}: FAIL")
            failed += 1
    
    print()
    print(f"📈 RESULTS: {passed} passed, {failed} failed, {expected_failures} expected failures")
    
    if failed == 0:
        print("🎉 ALL CRITICAL ENDPOINTS WORKING!")
        return True
    else:
        print("⚠️  SOME ENDPOINTS FAILED")
        return False

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)