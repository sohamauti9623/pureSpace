#!/usr/bin/env python3
"""
Additional test for room processing endpoint
"""

import requests
import json
import time
import subprocess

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
TEST_IMAGE_BASE64 = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="

def create_test_data():
    """Create test user and session"""
    mongo_commands = f"""
use('test_database');
var userId = '{TEST_USER_DATA["user_id"]}';
var sessionToken = '{TEST_SESSION_TOKEN}';
var expiresAt = new Date(Date.now() + 7*24*60*60*1000);

db.users.insertOne({{
  user_id: userId,
  email: '{TEST_USER_DATA["email"]}',
  name: '{TEST_USER_DATA["name"]}',
  picture: '{TEST_USER_DATA["picture"]}',
  created_at: new Date()
}});

db.user_sessions.insertOne({{
  user_id: userId,
  session_token: sessionToken,
  expires_at: expiresAt,
  created_at: new Date()
}});

print('Test data created');
"""
    
    result = subprocess.run(['mongosh', '--eval', mongo_commands], capture_output=True, text=True)
    return result.returncode == 0

def cleanup_test_data():
    """Clean up test data"""
    mongo_commands = f"""
use('test_database');
var userId = '{TEST_USER_DATA["user_id"]}';
var sessionToken = '{TEST_SESSION_TOKEN}';

db.users.deleteOne({{user_id: userId}});
db.user_sessions.deleteOne({{session_token: sessionToken}});
db.rooms.deleteMany({{user_id: userId}});

print('Cleanup complete');
"""
    
    subprocess.run(['mongosh', '--eval', mongo_commands], capture_output=True, text=True)

def test_room_processing():
    """Test room processing endpoint"""
    print("Testing Room Processing Endpoint...")
    
    # Create test data
    if not create_test_data():
        print("❌ Failed to create test data")
        return False
    
    try:
        headers = {"Authorization": f"Bearer {TEST_SESSION_TOKEN}"}
        
        # First create a room
        room_payload = {
            "original_image": TEST_IMAGE_BASE64,
            "name": "Processing Test Room"
        }
        
        room_response = requests.post(f"{API_BASE}/rooms", json=room_payload, headers=headers)
        
        if room_response.status_code != 200:
            print(f"❌ Failed to create room: {room_response.status_code}")
            return False
        
        room_data = room_response.json()
        room_id = room_data["room_id"]
        print(f"✅ Created room: {room_id}")
        
        # Test processing endpoint
        process_payload = {
            "prompt": "a clean, modern room with white walls"
        }
        
        process_response = requests.post(
            f"{API_BASE}/rooms/{room_id}/process",
            json=process_payload,
            headers=headers
        )
        
        print(f"Process Status Code: {process_response.status_code}")
        print(f"Process Response: {process_response.text}")
        
        if process_response.status_code == 200:
            process_data = process_response.json()
            if process_data.get("success") and process_data.get("room_id") == room_id:
                print("✅ Room processing endpoint working correctly")
                return True
            else:
                print(f"❌ Unexpected process response: {process_data}")
                return False
        else:
            print(f"❌ Process endpoint failed: {process_response.status_code}")
            return False
            
    except Exception as e:
        print(f"❌ Error testing room processing: {e}")
        return False
    finally:
        cleanup_test_data()

def test_delete_room():
    """Test room deletion endpoint"""
    print("Testing Room Deletion Endpoint...")
    
    # Create test data
    if not create_test_data():
        print("❌ Failed to create test data")
        return False
    
    try:
        headers = {"Authorization": f"Bearer {TEST_SESSION_TOKEN}"}
        
        # Create a room
        room_payload = {
            "original_image": TEST_IMAGE_BASE64,
            "name": "Delete Test Room"
        }
        
        room_response = requests.post(f"{API_BASE}/rooms", json=room_payload, headers=headers)
        
        if room_response.status_code != 200:
            print(f"❌ Failed to create room: {room_response.status_code}")
            return False
        
        room_data = room_response.json()
        room_id = room_data["room_id"]
        print(f"✅ Created room for deletion: {room_id}")
        
        # Test delete endpoint
        delete_response = requests.delete(f"{API_BASE}/rooms/{room_id}", headers=headers)
        
        print(f"Delete Status Code: {delete_response.status_code}")
        print(f"Delete Response: {delete_response.text}")
        
        if delete_response.status_code == 200:
            delete_data = delete_response.json()
            if delete_data.get("success"):
                print("✅ Room deletion endpoint working correctly")
                
                # Verify room is deleted
                get_response = requests.get(f"{API_BASE}/rooms/{room_id}", headers=headers)
                if get_response.status_code == 404:
                    print("✅ Room successfully deleted (404 on get)")
                    return True
                else:
                    print(f"⚠️  Room still exists after deletion: {get_response.status_code}")
                    return False
            else:
                print(f"❌ Unexpected delete response: {delete_data}")
                return False
        else:
            print(f"❌ Delete endpoint failed: {delete_response.status_code}")
            return False
            
    except Exception as e:
        print(f"❌ Error testing room deletion: {e}")
        return False
    finally:
        cleanup_test_data()

def test_logout():
    """Test logout endpoint"""
    print("Testing Logout Endpoint...")
    
    # Create test data
    if not create_test_data():
        print("❌ Failed to create test data")
        return False
    
    try:
        headers = {"Authorization": f"Bearer {TEST_SESSION_TOKEN}"}
        
        # Test logout endpoint
        logout_response = requests.post(f"{API_BASE}/auth/logout", headers=headers)
        
        print(f"Logout Status Code: {logout_response.status_code}")
        print(f"Logout Response: {logout_response.text}")
        
        if logout_response.status_code == 200:
            logout_data = logout_response.json()
            if logout_data.get("success"):
                print("✅ Logout endpoint working correctly")
                return True
            else:
                print(f"❌ Unexpected logout response: {logout_data}")
                return False
        else:
            print(f"❌ Logout endpoint failed: {logout_response.status_code}")
            return False
            
    except Exception as e:
        print(f"❌ Error testing logout: {e}")
        return False
    finally:
        cleanup_test_data()

if __name__ == "__main__":
    print("=" * 60)
    print("ADDITIONAL BACKEND API TESTS")
    print("=" * 60)
    
    results = []
    results.append(test_room_processing())
    results.append(test_delete_room())
    results.append(test_logout())
    
    passed = sum(results)
    total = len(results)
    
    print("\n" + "=" * 60)
    print("ADDITIONAL TEST SUMMARY")
    print("=" * 60)
    print(f"Results: {passed}/{total} additional tests passed")
    
    if passed == total:
        print("✅ All additional backend tests passed!")
    else:
        print(f"❌ {total - passed} additional tests failed")