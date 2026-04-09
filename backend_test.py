#!/usr/bin/env python3
"""
PureSpace AI Backend API Testing Script
Tests all backend endpoints with proper authentication flow
"""

import requests
import json
import base64
import time
from datetime import datetime, timezone, timedelta
import subprocess
import sys

# Configuration
BACKEND_URL = "https://room-revamp-ai.preview.emergentagent.com"
API_BASE = f"{BACKEND_URL}/api"

# Test data
TEST_USER_DATA = {
    "user_id": f"test-user-{int(time.time())}",
    "email": f"test.user.{int(time.time())}@example.com",
    "name": "Test User",
    "picture": "https://via.placeholder.com/150"
}

TEST_SESSION_TOKEN = f"test_session_{int(time.time())}"

# Small test image (1x1 pixel PNG in base64)
TEST_IMAGE_BASE64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="

class Colors:
    GREEN = '\033[92m'
    RED = '\033[91m'
    YELLOW = '\033[93m'
    BLUE = '\033[94m'
    END = '\033[0m'
    BOLD = '\033[1m'

def print_test_header(test_name):
    print(f"\n{Colors.BLUE}{Colors.BOLD}{'='*60}{Colors.END}")
    print(f"{Colors.BLUE}{Colors.BOLD}Testing: {test_name}{Colors.END}")
    print(f"{Colors.BLUE}{Colors.BOLD}{'='*60}{Colors.END}")

def print_success(message):
    print(f"{Colors.GREEN}✅ {message}{Colors.END}")

def print_error(message):
    print(f"{Colors.RED}❌ {message}{Colors.END}")

def print_warning(message):
    print(f"{Colors.YELLOW}⚠️  {message}{Colors.END}")

def print_info(message):
    print(f"{Colors.BLUE}ℹ️  {message}{Colors.END}")

def create_test_data_in_mongodb():
    """Create test user and session in MongoDB"""
    print_test_header("Creating Test Data in MongoDB")
    
    try:
        # Create MongoDB commands
        mongo_commands = f"""
use('test_database');
var userId = '{TEST_USER_DATA["user_id"]}';
var sessionToken = '{TEST_SESSION_TOKEN}';
var expiresAt = new Date(Date.now() + 7*24*60*60*1000);

// Insert test user
db.users.insertOne({{
  user_id: userId,
  email: '{TEST_USER_DATA["email"]}',
  name: '{TEST_USER_DATA["name"]}',
  picture: '{TEST_USER_DATA["picture"]}',
  created_at: new Date()
}});

// Insert test session
db.user_sessions.insertOne({{
  user_id: userId,
  session_token: sessionToken,
  expires_at: expiresAt,
  created_at: new Date()
}});

print('Test data created successfully');
print('User ID: ' + userId);
print('Session Token: ' + sessionToken);
"""
        
        # Execute MongoDB commands
        result = subprocess.run(
            ['mongosh', '--eval', mongo_commands],
            capture_output=True,
            text=True,
            timeout=30
        )
        
        if result.returncode == 0:
            print_success("Test user and session created in MongoDB")
            print_info(f"User ID: {TEST_USER_DATA['user_id']}")
            print_info(f"Session Token: {TEST_SESSION_TOKEN}")
            return True
        else:
            print_error(f"MongoDB command failed: {result.stderr}")
            return False
            
    except subprocess.TimeoutExpired:
        print_error("MongoDB command timed out")
        return False
    except Exception as e:
        print_error(f"Error creating test data: {e}")
        return False

def test_health_endpoint():
    """Test GET /api/health"""
    print_test_header("Health Check Endpoint")
    
    try:
        response = requests.get(f"{API_BASE}/health", timeout=10)
        
        print_info(f"Status Code: {response.status_code}")
        print_info(f"Response: {response.text}")
        
        if response.status_code == 200:
            data = response.json()
            if data.get("status") == "healthy":
                print_success("Health check passed")
                return True
            else:
                print_error(f"Unexpected health status: {data}")
                return False
        else:
            print_error(f"Health check failed with status {response.status_code}")
            return False
            
    except requests.exceptions.RequestException as e:
        print_error(f"Health check request failed: {e}")
        return False
    except Exception as e:
        print_error(f"Health check error: {e}")
        return False

def test_auth_session_invalid():
    """Test POST /api/auth/session with invalid session_id"""
    print_test_header("Auth Session Exchange (Invalid)")
    
    try:
        payload = {"session_id": "invalid_session_id_12345"}
        response = requests.post(
            f"{API_BASE}/auth/session",
            json=payload,
            timeout=10
        )
        
        print_info(f"Status Code: {response.status_code}")
        print_info(f"Response: {response.text}")
        
        if response.status_code == 401:
            print_success("Correctly rejected invalid session_id with 401")
            return True
        else:
            print_error(f"Expected 401, got {response.status_code}")
            return False
            
    except requests.exceptions.RequestException as e:
        print_error(f"Auth session request failed: {e}")
        return False
    except Exception as e:
        print_error(f"Auth session error: {e}")
        return False

def test_auth_me_unauthenticated():
    """Test GET /api/auth/me without authentication"""
    print_test_header("Get Current User (Unauthenticated)")
    
    try:
        response = requests.get(f"{API_BASE}/auth/me", timeout=10)
        
        print_info(f"Status Code: {response.status_code}")
        print_info(f"Response: {response.text}")
        
        if response.status_code == 401:
            print_success("Correctly rejected unauthenticated request with 401")
            return True
        else:
            print_error(f"Expected 401, got {response.status_code}")
            return False
            
    except requests.exceptions.RequestException as e:
        print_error(f"Auth me request failed: {e}")
        return False
    except Exception as e:
        print_error(f"Auth me error: {e}")
        return False

def test_auth_me_authenticated():
    """Test GET /api/auth/me with authentication"""
    print_test_header("Get Current User (Authenticated)")
    
    try:
        headers = {"Authorization": f"Bearer {TEST_SESSION_TOKEN}"}
        response = requests.get(f"{API_BASE}/auth/me", headers=headers, timeout=10)
        
        print_info(f"Status Code: {response.status_code}")
        print_info(f"Response: {response.text}")
        
        if response.status_code == 200:
            data = response.json()
            if data.get("user_id") == TEST_USER_DATA["user_id"]:
                print_success("Successfully retrieved authenticated user data")
                return True
            else:
                print_error(f"User data mismatch. Expected user_id: {TEST_USER_DATA['user_id']}, got: {data.get('user_id')}")
                return False
        else:
            print_error(f"Expected 200, got {response.status_code}")
            return False
            
    except requests.exceptions.RequestException as e:
        print_error(f"Auth me request failed: {e}")
        return False
    except Exception as e:
        print_error(f"Auth me error: {e}")
        return False

def test_create_room():
    """Test POST /api/rooms"""
    print_test_header("Create Room")
    
    try:
        headers = {"Authorization": f"Bearer {TEST_SESSION_TOKEN}"}
        payload = {
            "original_image": TEST_IMAGE_BASE64,
            "name": "Test Room"
        }
        
        response = requests.post(
            f"{API_BASE}/rooms",
            json=payload,
            headers=headers,
            timeout=10
        )
        
        print_info(f"Status Code: {response.status_code}")
        print_info(f"Response: {response.text}")
        
        if response.status_code == 200:
            data = response.json()
            room_id = data.get("room_id")
            if room_id and data.get("user_id") == TEST_USER_DATA["user_id"]:
                print_success(f"Successfully created room with ID: {room_id}")
                return room_id
            else:
                print_error(f"Room creation response missing required fields: {data}")
                return None
        else:
            print_error(f"Expected 200, got {response.status_code}")
            return None
            
    except requests.exceptions.RequestException as e:
        print_error(f"Create room request failed: {e}")
        return None
    except Exception as e:
        print_error(f"Create room error: {e}")
        return None

def test_get_rooms():
    """Test GET /api/rooms"""
    print_test_header("Get All Rooms")
    
    try:
        headers = {"Authorization": f"Bearer {TEST_SESSION_TOKEN}"}
        response = requests.get(f"{API_BASE}/rooms", headers=headers, timeout=10)
        
        print_info(f"Status Code: {response.status_code}")
        print_info(f"Response: {response.text}")
        
        if response.status_code == 200:
            data = response.json()
            if isinstance(data, list):
                print_success(f"Successfully retrieved {len(data)} rooms")
                return True
            else:
                print_error(f"Expected list response, got: {type(data)}")
                return False
        else:
            print_error(f"Expected 200, got {response.status_code}")
            return False
            
    except requests.exceptions.RequestException as e:
        print_error(f"Get rooms request failed: {e}")
        return False
    except Exception as e:
        print_error(f"Get rooms error: {e}")
        return False

def test_get_specific_room(room_id):
    """Test GET /api/rooms/{room_id}"""
    print_test_header(f"Get Specific Room (ID: {room_id})")
    
    if not room_id:
        print_error("No room_id provided for testing")
        return False
    
    try:
        headers = {"Authorization": f"Bearer {TEST_SESSION_TOKEN}"}
        response = requests.get(f"{API_BASE}/rooms/{room_id}", headers=headers, timeout=10)
        
        print_info(f"Status Code: {response.status_code}")
        print_info(f"Response: {response.text}")
        
        if response.status_code == 200:
            data = response.json()
            if data.get("room_id") == room_id and data.get("user_id") == TEST_USER_DATA["user_id"]:
                print_success(f"Successfully retrieved room {room_id}")
                return True
            else:
                print_error(f"Room data mismatch: {data}")
                return False
        else:
            print_error(f"Expected 200, got {response.status_code}")
            return False
            
    except requests.exceptions.RequestException as e:
        print_error(f"Get specific room request failed: {e}")
        return False
    except Exception as e:
        print_error(f"Get specific room error: {e}")
        return False

def cleanup_test_data():
    """Clean up test data from MongoDB"""
    print_test_header("Cleaning Up Test Data")
    
    try:
        mongo_commands = f"""
use('test_database');
var userId = '{TEST_USER_DATA["user_id"]}';
var sessionToken = '{TEST_SESSION_TOKEN}';

// Remove test user
db.users.deleteOne({{user_id: userId}});

// Remove test session
db.user_sessions.deleteOne({{session_token: sessionToken}});

// Remove test rooms
db.rooms.deleteMany({{user_id: userId}});

print('Test data cleaned up successfully');
"""
        
        result = subprocess.run(
            ['mongosh', '--eval', mongo_commands],
            capture_output=True,
            text=True,
            timeout=30
        )
        
        if result.returncode == 0:
            print_success("Test data cleaned up successfully")
            return True
        else:
            print_warning(f"Cleanup warning: {result.stderr}")
            return False
            
    except Exception as e:
        print_warning(f"Cleanup warning: {e}")
        return False

def main():
    """Run all backend API tests"""
    print(f"{Colors.BOLD}{Colors.BLUE}")
    print("=" * 80)
    print("           PURESPACE AI BACKEND API TESTING")
    print("=" * 80)
    print(f"{Colors.END}")
    
    print_info(f"Backend URL: {BACKEND_URL}")
    print_info(f"API Base: {API_BASE}")
    print_info(f"Test User: {TEST_USER_DATA['email']}")
    
    results = {}
    
    # Test 1: Health Check
    results['health'] = test_health_endpoint()
    
    # Test 2: Invalid Session Exchange
    results['auth_session_invalid'] = test_auth_session_invalid()
    
    # Test 3: Unauthenticated /me
    results['auth_me_unauth'] = test_auth_me_unauthenticated()
    
    # Setup: Create test data
    if not create_test_data_in_mongodb():
        print_error("Failed to create test data. Stopping tests.")
        return
    
    # Test 4: Authenticated /me
    results['auth_me_auth'] = test_auth_me_authenticated()
    
    # Test 5: Create Room
    room_id = test_create_room()
    results['create_room'] = room_id is not None
    
    # Test 6: Get All Rooms
    results['get_rooms'] = test_get_rooms()
    
    # Test 7: Get Specific Room
    results['get_specific_room'] = test_get_specific_room(room_id)
    
    # Cleanup
    cleanup_test_data()
    
    # Summary
    print_test_header("TEST SUMMARY")
    
    passed = sum(1 for result in results.values() if result)
    total = len(results)
    
    for test_name, result in results.items():
        status = "PASS" if result else "FAIL"
        color = Colors.GREEN if result else Colors.RED
        print(f"{color}{status:>6}{Colors.END} - {test_name}")
    
    print(f"\n{Colors.BOLD}Results: {passed}/{total} tests passed{Colors.END}")
    
    if passed == total:
        print_success("All backend API tests passed!")
        return True
    else:
        print_error(f"{total - passed} tests failed")
        return False

if __name__ == "__main__":
    success = main()
    sys.exit(0 if success else 1)