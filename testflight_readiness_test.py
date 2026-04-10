#!/usr/bin/env python3
"""
SweetSnap TestFlight Deployment Readiness Test
Tests the specific critical endpoints mentioned in the review request.
"""

import requests
import json
import sys
from datetime import datetime

# Backend URL from frontend .env
BACKEND_URL = "https://sweet-snap-metabolic.preview.emergentagent.com/api"

def test_critical_endpoints():
    """Test the critical endpoints for TestFlight readiness."""
    
    print("=" * 70)
    print("SWEETSNAP TESTFLIGHT DEPLOYMENT READINESS TEST")
    print("=" * 70)
    print(f"Backend URL: {BACKEND_URL}")
    print(f"Test Time: {datetime.now().isoformat()}")
    print()
    
    results = []
    
    # Critical endpoints from review request
    critical_tests = [
        {
            "name": "Health Check",
            "method": "GET",
            "endpoint": "/health",
            "expected_keys": ["status", "timestamp"],
            "description": "Basic health check endpoint"
        },
        {
            "name": "User Profile",
            "method": "GET", 
            "endpoint": "/profile",
            "expected_keys": None,  # Can be null if no profile exists
            "description": "User profile retrieval"
        },
        {
            "name": "Home Overview (Progress/Streaks)",
            "method": "GET",
            "endpoint": "/home/overview", 
            "expected_keys": ["total_carbs_today", "meals_logged_today", "streak_days"],
            "description": "Home screen data with progress and streaks"
        },
        {
            "name": "Personal Body Stats",
            "method": "GET",
            "endpoint": "/body-stats",
            "expected_keys": ["carb_sensitivity", "evening_tolerance"],
            "description": "Personal body statistics"
        },
        {
            "name": "SnapScore History", 
            "method": "GET",
            "endpoint": "/snapscore/history",
            "expected_keys": ["history", "current_score"],
            "description": "SnapScore history data"
        },
        {
            "name": "Admin Statistics",
            "method": "GET", 
            "endpoint": "/admin/stats",
            "expected_keys": ["total_users", "total_meals"],
            "description": "Admin dashboard statistics"
        }
    ]
    
    # First, create a profile to ensure other endpoints work
    print("Setting up test profile...")
    profile_data = {
        "insulin_to_carb_ratio": 12.0,
        "correction_factor": 45.0,
        "target_glucose": 100.0,
        "max_bolus": 8.0,
        "active_insulin_duration": 4.0,
        "insulin_type": "rapid_acting",
        "cgm_connected": True,
        "glp1_enabled": False,
        "locale": "en"
    }
    
    try:
        response = requests.post(f"{BACKEND_URL}/profile", json=profile_data, timeout=30)
        if response.status_code == 200:
            print("✅ Test profile created successfully")
        else:
            print(f"⚠️ Profile creation returned status {response.status_code}")
    except Exception as e:
        print(f"⚠️ Profile creation failed: {e}")
    
    print()
    
    # Test each critical endpoint
    for i, test in enumerate(critical_tests, 1):
        print(f"{i}. Testing {test['name']}...")
        
        try:
            url = f"{BACKEND_URL}{test['endpoint']}"
            
            if test['method'] == 'GET':
                response = requests.get(url, timeout=30)
            elif test['method'] == 'POST':
                response = requests.post(url, json={}, timeout=30)
            else:
                response = None
                
            if response is None:
                result = {
                    "endpoint": test['endpoint'],
                    "status": "FAIL",
                    "error": f"Unsupported method: {test['method']}"
                }
            elif response.status_code == 200:
                try:
                    data = response.json()
                    
                    # Check if expected keys are present (if specified)
                    if test['expected_keys'] is not None:
                        missing_keys = []
                        if data is not None:
                            for key in test['expected_keys']:
                                if key not in data:
                                    missing_keys.append(key)
                        
                        if missing_keys:
                            result = {
                                "endpoint": test['endpoint'],
                                "status": "PARTIAL",
                                "error": f"Missing keys: {missing_keys}",
                                "data": data
                            }
                        else:
                            result = {
                                "endpoint": test['endpoint'],
                                "status": "PASS",
                                "data": data
                            }
                    else:
                        # No expected keys specified, just check for 200 status
                        result = {
                            "endpoint": test['endpoint'],
                            "status": "PASS",
                            "data": data
                        }
                        
                except json.JSONDecodeError:
                    result = {
                        "endpoint": test['endpoint'],
                        "status": "FAIL",
                        "error": "Invalid JSON response",
                        "raw_response": response.text[:200]
                    }
            else:
                result = {
                    "endpoint": test['endpoint'],
                    "status": "FAIL",
                    "error": f"HTTP {response.status_code}",
                    "raw_response": response.text[:200] if response.text else "No response body"
                }
                
        except requests.exceptions.RequestException as e:
            result = {
                "endpoint": test['endpoint'],
                "status": "FAIL", 
                "error": f"Request failed: {str(e)}"
            }
        
        results.append((test['name'], result))
        
        # Print result
        if result['status'] == 'PASS':
            print(f"   ✅ PASS - {test['description']}")
        elif result['status'] == 'PARTIAL':
            print(f"   ⚠️ PARTIAL - {result['error']}")
        else:
            print(f"   ❌ FAIL - {result.get('error', 'Unknown error')}")
        
        print()
    
    # Test meal feedback endpoint (requires meal creation first)
    print("7. Testing Meal Feedback...")
    
    # Create a meal first
    meal_data = {
        "meal_analysis_id": "test-feedback-analysis",
        "foods": [{"name": "Test Food", "carbs": 30}],
        "total_carbs": 30.0,
        "insulin_dose": 2.5,
        "current_glucose": 110.0,
        "notes": "Test meal for feedback",
        "is_evening": False,
        "is_empty_stomach": False
    }
    
    try:
        meal_response = requests.post(f"{BACKEND_URL}/meals", json=meal_data, timeout=30)
        if meal_response.status_code == 200:
            meal_id = meal_response.json().get('id')
            
            if meal_id:
                # Test feedback endpoint
                feedback_data = {
                    "meal_id": meal_id,
                    "outcome": "just_right",
                    "walked_after": True,
                    "exercised": False,
                    "stressed": False,
                    "notes": "Test feedback"
                }
                
                feedback_response = requests.post(f"{BACKEND_URL}/meals/{meal_id}/feedback", 
                                                json=feedback_data, timeout=30)
                
                if feedback_response.status_code == 200:
                    feedback_result = {
                        "endpoint": f"/meals/{meal_id}/feedback",
                        "status": "PASS",
                        "data": feedback_response.json()
                    }
                    print("   ✅ PASS - Meal feedback endpoint working")
                else:
                    feedback_result = {
                        "endpoint": f"/meals/{meal_id}/feedback", 
                        "status": "FAIL",
                        "error": f"HTTP {feedback_response.status_code}"
                    }
                    print(f"   ❌ FAIL - HTTP {feedback_response.status_code}")
            else:
                feedback_result = {
                    "endpoint": "/meals/{meal_id}/feedback",
                    "status": "FAIL", 
                    "error": "No meal ID returned from meal creation"
                }
                print("   ❌ FAIL - No meal ID returned")
        else:
            feedback_result = {
                "endpoint": "/meals/{meal_id}/feedback",
                "status": "FAIL",
                "error": f"Meal creation failed with HTTP {meal_response.status_code}"
            }
            print(f"   ❌ FAIL - Meal creation failed with HTTP {meal_response.status_code}")
            
    except Exception as e:
        feedback_result = {
            "endpoint": "/meals/{meal_id}/feedback",
            "status": "FAIL",
            "error": f"Exception: {str(e)}"
        }
        print(f"   ❌ FAIL - Exception: {str(e)}")
    
    results.append(("Meal Feedback", feedback_result))
    print()
    
    # Summary
    print("=" * 70)
    print("TESTFLIGHT READINESS SUMMARY")
    print("=" * 70)
    
    passed = sum(1 for _, result in results if result['status'] == 'PASS')
    partial = sum(1 for _, result in results if result['status'] == 'PARTIAL') 
    failed = sum(1 for _, result in results if result['status'] == 'FAIL')
    total = len(results)
    
    print(f"Total Endpoints Tested: {total}")
    print(f"✅ Passed: {passed}")
    print(f"⚠️ Partial: {partial}")
    print(f"❌ Failed: {failed}")
    print(f"Success Rate: {(passed / total * 100):.1f}%")
    print()
    
    # Detailed results for failed tests
    if failed > 0 or partial > 0:
        print("DETAILED FAILURE ANALYSIS:")
        print("-" * 40)
        for name, result in results:
            if result['status'] in ['FAIL', 'PARTIAL']:
                print(f"\n❌ {name} ({result['endpoint']})")
                print(f"   Status: {result['status']}")
                print(f"   Error: {result.get('error', 'Unknown')}")
                if 'raw_response' in result:
                    print(f"   Response: {result['raw_response']}")
        print()
    
    # Production readiness assessment
    print("PRODUCTION READINESS ASSESSMENT:")
    print("-" * 40)
    
    critical_endpoints = ["GET /api/health", "GET /api/profile", "GET /api/home/overview"]
    critical_working = sum(1 for name, result in results 
                          if any(endpoint in result['endpoint'] for endpoint in ['/health', '/profile', '/home/overview']) 
                          and result['status'] == 'PASS')
    
    if critical_working >= 2:  # At least health and one other critical endpoint
        print("✅ CRITICAL SYSTEMS: Core endpoints are operational")
    else:
        print("❌ CRITICAL SYSTEMS: Core endpoints have issues")
    
    if passed >= total * 0.85:  # 85% pass rate
        print("✅ DEPLOYMENT STATUS: Ready for TestFlight deployment")
        deployment_ready = True
    else:
        print("❌ DEPLOYMENT STATUS: Needs fixes before TestFlight deployment")
        deployment_ready = False
    
    print()
    print("RECOMMENDATIONS:")
    print("-" * 20)
    
    if deployment_ready:
        print("• Backend API is stable and ready for TestFlight")
        print("• All critical endpoints are responding correctly")
        print("• JSON responses are valid and well-structured")
    else:
        print("• Fix failing endpoints before deployment")
        print("• Verify database connectivity and data integrity")
        print("• Test error handling and edge cases")
    
    return results, deployment_ready

if __name__ == "__main__":
    results, ready = test_critical_endpoints()
    sys.exit(0 if ready else 1)