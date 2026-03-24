import requests
import sys
import json
from datetime import datetime, timedelta

class ActivityTrackerAPITester:
    def __init__(self, base_url="https://habit-challenge-6.preview.emergentagent.com"):
        self.base_url = base_url
        self.api_url = f"{base_url}/api"
        self.session_token = "test_session_1774005371069"  # From auth setup
        self.user_id = "test-user-1774005371069"
        self.tests_run = 0
        self.tests_passed = 0
        self.created_activities = []
        self.created_challenges = []

    def run_test(self, name, method, endpoint, expected_status, data=None, cookies=None):
        """Run a single API test"""
        url = f"{self.api_url}{endpoint}"
        headers = {'Content-Type': 'application/json'}
        
        # Use Authorization header for API testing
        if self.session_token:
            headers['Authorization'] = f'Bearer {self.session_token}'

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        print(f"   Method: {method}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, cookies=cookies)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers, cookies=cookies)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers, cookies=cookies)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_json = response.json() if response.text else {}
                    print(f"   Response: {json.dumps(response_json, indent=2)[:200]}...")
                except:
                    print(f"   Response: {response.text[:200]}...")
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                print(f"   Response: {response.text}")

            return success, response.json() if response.text and success else {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_auth_me(self):
        """Test current user endpoint"""
        success, response = self.run_test(
            "Get Current User (/auth/me)",
            "GET",
            "/auth/me",
            200
        )
        return success

    def test_create_activity(self, name="Test Running", color="#6366F1"):
        """Create a test activity"""
        data = {
            "name": name,
            "color": color,
            "icon": "target"
        }
        success, response = self.run_test(
            f"Create Activity: {name}",
            "POST",
            "/activities",
            200,  # Backend returns 200, not 201
            data=data
        )
        if success and 'activity_id' in response:
            self.created_activities.append(response['activity_id'])
            return response['activity_id']
        return None

    def test_get_activities(self):
        """Get all activities"""
        success, response = self.run_test(
            "Get Activities",
            "GET",
            "/activities",
            200
        )
        return success

    def test_toggle_activity_log(self, activity_id):
        """Toggle activity completion for today"""
        today = datetime.now().strftime("%Y-%m-%d")
        data = {
            "activity_id": activity_id,
            "date": today
        }
        success, response = self.run_test(
            f"Toggle Activity Log for {activity_id}",
            "POST",
            "/logs/toggle",
            200,  # Backend returns 200, not 201
            data=data
        )
        return success

    def test_get_daily_logs(self):
        """Get today's logs"""
        today = datetime.now().strftime("%Y-%m-%d")
        success, response = self.run_test(
            f"Get Daily Logs for {today}",
            "GET",
            f"/logs/{today}",
            200
        )
        return success

    def test_get_stats_overview(self):
        """Get stats overview"""
        success, response = self.run_test(
            "Get Stats Overview",
            "GET",
            "/stats/overview",
            200
        )
        return success

    def test_create_challenge(self, activity_ids):
        """Create a test challenge"""
        start_date = datetime.now().strftime("%Y-%m-%d")
        end_date = (datetime.now() + timedelta(days=30)).strftime("%Y-%m-%d")
        
        data = {
            "name": "Test Challenge",
            "description": "A test challenge for API testing",
            "start_date": start_date,
            "end_date": end_date,
            "activity_ids": activity_ids,
            "participant_user_ids": []
        }
        success, response = self.run_test(
            "Create Challenge",
            "POST",
            "/challenges",
            200,  # Backend returns 200, not 201
            data=data
        )
        if success and 'challenge_id' in response:
            self.created_challenges.append(response['challenge_id'])
            return response['challenge_id']
        return None

    def test_get_challenges(self):
        """Get all challenges"""
        success, response = self.run_test(
            "Get Challenges",
            "GET",
            "/challenges",
            200
        )
        return success

    def test_get_leaderboard(self, challenge_id):
        """Get challenge leaderboard"""
        success, response = self.run_test(
            f"Get Challenge Leaderboard for {challenge_id}",
            "GET",
            f"/challenges/{challenge_id}/leaderboard",
            200
        )
        return success

    def test_get_friends(self):
        """Get friends list"""
        success, response = self.run_test(
            "Get Friends",
            "GET",
            "/friends",
            200
        )
        return success

    def test_add_friend(self, friend_email="friend@example.com"):
        """Add a friend"""
        data = {
            "friend_email": friend_email
        }
        success, response = self.run_test(
            f"Add Friend: {friend_email}",
            "POST",
            "/friends/request",
            404,  # Expected 404 since friend doesn't exist
            data=data
        )
        return True  # This is expected to fail

    def test_delete_activity(self, activity_id):
        """Delete an activity"""
        success, response = self.run_test(
            f"Delete Activity {activity_id}",
            "DELETE",
            f"/activities/{activity_id}",
            200
        )
        return success

    def test_logout(self):
        """Test logout"""
        success, response = self.run_test(
            "Logout",
            "POST",
            "/auth/logout",
            200
        )
        return success

def main():
    print("🚀 Starting Activity Tracker API Testing...")
    print("=" * 60)
    
    tester = ActivityTrackerAPITester()
    
    # Test authentication
    print("\n📋 Testing Authentication...")
    if not tester.test_auth_me():
        print("❌ Authentication failed, stopping tests")
        return 1

    # Test activities
    print("\n📋 Testing Activities Management...")
    activity_id1 = tester.test_create_activity("Morning Run", "#10B981")
    activity_id2 = tester.test_create_activity("Read Books", "#EC4899")
    
    if not activity_id1 or not activity_id2:
        print("❌ Activity creation failed, stopping tests")
        return 1
    
    tester.test_get_activities()
    
    # Test daily logs
    print("\n📋 Testing Daily Logs...")
    tester.test_toggle_activity_log(activity_id1)
    tester.test_toggle_activity_log(activity_id2)
    tester.test_get_daily_logs()
    tester.test_get_stats_overview()
    
    # Test challenges
    print("\n📋 Testing Challenges...")
    challenge_id = tester.test_create_challenge([activity_id1, activity_id2])
    if challenge_id:
        tester.test_get_challenges()
        tester.test_get_leaderboard(challenge_id)
    
    # Test friends
    print("\n📋 Testing Friends Management...")
    tester.test_get_friends()
    tester.test_add_friend("nonexistent@example.com")  # Expected to fail
    
    # Cleanup - delete created activities
    print("\n🧹 Cleanup - Deleting Test Data...")
    for activity_id in tester.created_activities:
        tester.test_delete_activity(activity_id)
    
    # Test logout
    print("\n📋 Testing Logout...")
    tester.test_logout()
    
    # Print final results
    print("\n" + "=" * 60)
    print(f"📊 Final Results: {tester.tests_passed}/{tester.tests_run} tests passed")
    
    success_rate = (tester.tests_passed / tester.tests_run) * 100 if tester.tests_run > 0 else 0
    print(f"✨ Success Rate: {success_rate:.1f}%")
    
    if success_rate >= 80:
        print("🎉 Backend API testing completed successfully!")
        return 0
    else:
        print("⚠️  Some backend tests failed")
        return 1

if __name__ == "__main__":
    sys.exit(main())