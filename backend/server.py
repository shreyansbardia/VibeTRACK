from fastapi import FastAPI, APIRouter, HTTPException, Cookie, Response, Request
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import httpx

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

app = FastAPI()
api_router = APIRouter(prefix="/api")

# Models
class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    created_at: datetime

class Activity(BaseModel):
    activity_id: str
    user_id: str
    name: str
    color: str
    icon: str
    created_at: datetime

class ActivityCreate(BaseModel):
    name: str
    color: str = "#6366F1"
    icon: str = "target"

class DailyLog(BaseModel):
    log_id: str
    user_id: str
    activity_id: str
    date: str
    completed: bool
    completed_at: Optional[datetime] = None

class Challenge(BaseModel):
    challenge_id: str
    creator_user_id: str
    name: str
    description: str
    start_date: str
    end_date: str
    is_public: bool
    created_at: datetime

class ChallengeCreate(BaseModel):
    name: str
    description: str
    start_date: str
    end_date: str
    is_public: bool = True
    initial_activities: List[dict] = []

class ChallengeActivity(BaseModel):
    activity_id: str
    challenge_id: str
    name: str
    color: str
    icon: str
    added_by_user_id: str
    added_at: datetime

class ChallengeParticipant(BaseModel):
    challenge_id: str
    user_id: str
    selected_activity_ids: List[str]
    joined_at: datetime

class JoinChallengeRequest(BaseModel):
    selected_activity_ids: List[str]
    new_activities: List[dict] = []

class Friend(BaseModel):
    user_id: str
    friend_user_id: str
    status: str
    created_at: datetime

class FriendRequest(BaseModel):
    friend_email: str

# Auth Helper
async def get_current_user(request: Request, session_token: Optional[str] = Cookie(None)) -> User:
    token = session_token
    if not token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            token = auth_header.split(" ", 1)[1]
    
    if not token:
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    session_doc = await db.user_sessions.find_one({"session_token": token}, {"_id": 0})
    if not session_doc:
        raise HTTPException(status_code=401, detail="Invalid session")
    
    expires_at = session_doc["expires_at"]
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=401, detail="Session expired")
    
    user_doc = await db.users.find_one({"user_id": session_doc["user_id"]}, {"_id": 0})
    if not user_doc:
        raise HTTPException(status_code=404, detail="User not found")
    
    if isinstance(user_doc["created_at"], str):
        user_doc["created_at"] = datetime.fromisoformat(user_doc["created_at"])
    
    return User(**user_doc)

# Auth Endpoints
@api_router.post("/auth/session")
async def create_session(request: Request, response: Response):
    body = await request.json()
    session_id = body.get("session_id")
    
    if not session_id:
        raise HTTPException(status_code=400, detail="session_id required")
    
    async with httpx.AsyncClient() as http_client:
        auth_response = await http_client.get(
            "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
            headers={"X-Session-ID": session_id}
        )
        
        if auth_response.status_code != 200:
            raise HTTPException(status_code=401, detail="Invalid session_id")
        
        user_data = auth_response.json()
    
    user_id = f"user_{uuid.uuid4().hex[:12]}"
    existing_user = await db.users.find_one({"email": user_data["email"]}, {"_id": 0})
    
    if existing_user:
        user_id = existing_user["user_id"]
        await db.users.update_one(
            {"user_id": user_id},
            {"$set": {
                "name": user_data["name"],
                "picture": user_data.get("picture")
            }}
        )
    else:
        new_user = {
            "user_id": user_id,
            "email": user_data["email"],
            "name": user_data["name"],
            "picture": user_data.get("picture"),
            "created_at": datetime.now(timezone.utc)
        }
        await db.users.insert_one(new_user)
    
    session_token = user_data["session_token"]
    session_doc = {
        "user_id": user_id,
        "session_token": session_token,
        "expires_at": datetime.now(timezone.utc) + timedelta(days=7),
        "created_at": datetime.now(timezone.utc)
    }
    await db.user_sessions.insert_one(session_doc)
    
    response.set_cookie(
        key="session_token",
        value=session_token,
        httponly=True,
        secure=True,
        samesite="none",
        max_age=7 * 24 * 60 * 60,
        path="/"
    )
    
    user_doc = await db.users.find_one({"user_id": user_id}, {"_id": 0})
    if isinstance(user_doc["created_at"], datetime):
        user_doc["created_at"] = user_doc["created_at"].isoformat()
    
    return {"user": user_doc}

@api_router.get("/auth/me")
async def get_me(request: Request, session_token: Optional[str] = Cookie(None)):
    user = await get_current_user(request, session_token)
    return user

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response, session_token: Optional[str] = Cookie(None)):
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
    
    response.delete_cookie("session_token", path="/", samesite="none", secure=True)
    return {"message": "Logged out"}

# Activities Endpoints
@api_router.get("/activities")
async def get_activities(request: Request, session_token: Optional[str] = Cookie(None)):
    user = await get_current_user(request, session_token)
    activities = await db.activities.find({"user_id": user.user_id}, {"_id": 0}).to_list(1000)
    
    for activity in activities:
        if isinstance(activity["created_at"], str):
            activity["created_at"] = datetime.fromisoformat(activity["created_at"])
    
    return activities

@api_router.post("/activities")
async def create_activity(activity_data: ActivityCreate, request: Request, session_token: Optional[str] = Cookie(None)):
    user = await get_current_user(request, session_token)
    
    activity_id = f"activity_{uuid.uuid4().hex[:12]}"
    activity = {
        "activity_id": activity_id,
        "user_id": user.user_id,
        "name": activity_data.name,
        "color": activity_data.color,
        "icon": activity_data.icon,
        "created_at": datetime.now(timezone.utc)
    }
    
    await db.activities.insert_one(activity)
    
    # Get the activity without the _id field to avoid ObjectId serialization issues
    created_activity = await db.activities.find_one({"activity_id": activity_id}, {"_id": 0})
    if isinstance(created_activity["created_at"], datetime):
        created_activity["created_at"] = created_activity["created_at"].isoformat()
    
    return created_activity

@api_router.delete("/activities/{activity_id}")
async def delete_activity(activity_id: str, request: Request, session_token: Optional[str] = Cookie(None)):
    user = await get_current_user(request, session_token)
    
    result = await db.activities.delete_one({"activity_id": activity_id, "user_id": user.user_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Activity not found")
    
    await db.daily_logs.delete_many({"activity_id": activity_id})
    
    return {"message": "Activity deleted"}

# Daily Logs Endpoints
@api_router.get("/logs/{date}")
async def get_daily_logs(date: str, request: Request, session_token: Optional[str] = Cookie(None)):
    user = await get_current_user(request, session_token)
    logs = await db.daily_logs.find({"user_id": user.user_id, "date": date}, {"_id": 0}).to_list(1000)
    
    for log in logs:
        if log.get("completed_at") and isinstance(log["completed_at"], str):
            log["completed_at"] = datetime.fromisoformat(log["completed_at"])
    
    return logs

@api_router.post("/logs/toggle")
async def toggle_log(request: Request, session_token: Optional[str] = Cookie(None)):
    user = await get_current_user(request, session_token)
    body = await request.json()
    activity_id = body.get("activity_id")
    date = body.get("date")
    
    if not activity_id or not date:
        raise HTTPException(status_code=400, detail="activity_id and date required")
    
    existing_log = await db.daily_logs.find_one(
        {"user_id": user.user_id, "activity_id": activity_id, "date": date},
        {"_id": 0}
    )
    
    if existing_log:
        new_completed = not existing_log["completed"]
        completed_at = datetime.now(timezone.utc) if new_completed else None
        
        await db.daily_logs.update_one(
            {"log_id": existing_log["log_id"]},
            {"$set": {"completed": new_completed, "completed_at": completed_at}}
        )
        
        existing_log["completed"] = new_completed
        existing_log["completed_at"] = completed_at.isoformat() if completed_at else None
        return existing_log
    else:
        log_id = f"log_{uuid.uuid4().hex[:12]}"
        new_log = {
            "log_id": log_id,
            "user_id": user.user_id,
            "activity_id": activity_id,
            "date": date,
            "completed": True,
            "completed_at": datetime.now(timezone.utc)
        }
        
        await db.daily_logs.insert_one(new_log)
        
        # Fetch the created log without _id to avoid ObjectId serialization issues
        created_log = await db.daily_logs.find_one({"log_id": log_id}, {"_id": 0})
        if isinstance(created_log["completed_at"], datetime):
            created_log["completed_at"] = created_log["completed_at"].isoformat()
        
        return created_log

@api_router.get("/stats/overview")
async def get_stats_overview(request: Request, session_token: Optional[str] = Cookie(None)):
    user = await get_current_user(request, session_token)
    
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    
    total_activities = await db.activities.count_documents({"user_id": user.user_id})
    
    today_logs = await db.daily_logs.find({"user_id": user.user_id, "date": today}, {"_id": 0}).to_list(1000)
    completed_today = sum(1 for log in today_logs if log["completed"])
    
    completion_rate = (completed_today / total_activities * 100) if total_activities > 0 else 0
    
    last_7_days = []
    for i in range(7):
        date = (datetime.now(timezone.utc) - timedelta(days=i)).strftime("%Y-%m-%d")
        last_7_days.append(date)
    
    logs_last_7 = await db.daily_logs.find(
        {"user_id": user.user_id, "date": {"$in": last_7_days}},
        {"_id": 0}
    ).to_list(10000)
    
    streak = 0
    for i in range(7):
        date = (datetime.now(timezone.utc) - timedelta(days=i)).strftime("%Y-%m-%d")
        date_logs = [log for log in logs_last_7 if log["date"] == date]
        completed = sum(1 for log in date_logs if log["completed"])
        
        if completed >= total_activities * 0.5:
            streak += 1
        else:
            break
    
    return {
        "total_activities": total_activities,
        "completed_today": completed_today,
        "completion_rate": round(completion_rate, 1),
        "current_streak": streak
    }

@api_router.get("/stats/friend/{friend_user_id}")
async def get_friend_stats(friend_user_id: str, request: Request, session_token: Optional[str] = Cookie(None)):
    user = await get_current_user(request, session_token)
    
    # Check if they are friends
    friendship = await db.friends.find_one({
        "user_id": user.user_id,
        "friend_user_id": friend_user_id,
        "status": "accepted"
    })
    
    if not friendship:
        raise HTTPException(status_code=403, detail="Not friends with this user")
    
    # Get friend's info
    friend = await db.users.find_one({"user_id": friend_user_id}, {"_id": 0})
    if not friend:
        raise HTTPException(status_code=404, detail="Friend not found")
    
    # Get friend's activities and logs (last 30 days)
    friend_activities = await db.activities.find({"user_id": friend_user_id}, {"_id": 0}).to_list(1000)
    
    dates = []
    for i in range(29, -1, -1):
        date = datetime.now(timezone.utc) - timedelta(days=i)
        dates.append(date.strftime("%Y-%m-%d"))
    
    logs = await db.daily_logs.find({
        "user_id": friend_user_id,
        "date": {"$in": dates}
    }, {"_id": 0}).to_list(10000)
    
    # Calculate stats
    total_activities = len(friend_activities)
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    today_logs = [log for log in logs if log["date"] == today]
    completed_today = sum(1 for log in today_logs if log["completed"])
    completion_rate = (completed_today / total_activities * 100) if total_activities > 0 else 0
    
    # Calculate streak
    streak = 0
    for i in range(7):
        date = (datetime.now(timezone.utc) - timedelta(days=i)).strftime("%Y-%m-%d")
        date_logs = [log for log in logs if log["date"] == date]
        completed = sum(1 for log in date_logs if log["completed"])
        
        if completed >= total_activities * 0.5:
            streak += 1
        else:
            break
    
    # Weekly data
    last_7_days = dates[-7:]
    weekly_data = []
    for date in last_7_days:
        date_logs = [log for log in logs if log["date"] == date]
        completed = sum(1 for log in date_logs if log["completed"])
        weekly_data.append({
            "date": datetime.fromisoformat(date).strftime("%a"),
            "completed": completed,
            "total": total_activities
        })
    
    # Activity breakdown
    activity_breakdown = []
    for activity in friend_activities:
        activity_logs = [log for log in logs if log["activity_id"] == activity["activity_id"] and log["completed"]]
        activity_breakdown.append({
            "name": activity["name"],
            "count": len(activity_logs),
            "color": activity["color"]
        })
    
    return {
        "user": {
            "user_id": friend["user_id"],
            "name": friend["name"],
            "email": friend["email"],
            "picture": friend.get("picture")
        },
        "stats": {
            "total_activities": total_activities,
            "completed_today": completed_today,
            "completion_rate": round(completion_rate, 1),
            "current_streak": streak
        },
        "weekly_data": weekly_data,
        "activity_breakdown": activity_breakdown
    }

# Challenges Endpoints
@api_router.get("/challenges")
async def get_challenges(request: Request, session_token: Optional[str] = Cookie(None)):
    user = await get_current_user(request, session_token)
    
    # Get challenges where user is a participant
    participants = await db.challenge_participants.find(
        {"user_id": user.user_id},
        {"_id": 0}
    ).to_list(1000)
    
    challenge_ids = [p["challenge_id"] for p in participants]
    
    challenges = await db.challenges.find(
        {"challenge_id": {"$in": challenge_ids}},
        {"_id": 0}
    ).to_list(1000)
    
    for challenge in challenges:
        if isinstance(challenge["created_at"], str):
            challenge["created_at"] = datetime.fromisoformat(challenge["created_at"])
        
        # Get participant count
        participant_count = await db.challenge_participants.count_documents({"challenge_id": challenge["challenge_id"]})
        challenge["participant_count"] = participant_count
    
    return challenges

@api_router.get("/challenges/public")
async def get_public_challenges(request: Request, session_token: Optional[str] = Cookie(None)):
    user = await get_current_user(request, session_token)
    
    # Get all public challenges
    challenges = await db.challenges.find(
        {"is_public": True},
        {"_id": 0}
    ).to_list(1000)
    
    # Check which ones user has joined
    user_challenge_ids = []
    participants = await db.challenge_participants.find(
        {"user_id": user.user_id},
        {"_id": 0}
    ).to_list(1000)
    user_challenge_ids = [p["challenge_id"] for p in participants]
    
    for challenge in challenges:
        if isinstance(challenge["created_at"], str):
            challenge["created_at"] = datetime.fromisoformat(challenge["created_at"])
        
        challenge["is_joined"] = challenge["challenge_id"] in user_challenge_ids
        
        # Get participant count
        participant_count = await db.challenge_participants.count_documents({"challenge_id": challenge["challenge_id"]})
        challenge["participant_count"] = participant_count
    
    return challenges

@api_router.post("/challenges")
async def create_challenge(challenge_data: ChallengeCreate, request: Request, session_token: Optional[str] = Cookie(None)):
    user = await get_current_user(request, session_token)
    
    challenge_id = f"challenge_{uuid.uuid4().hex[:12]}"
    
    challenge = {
        "challenge_id": challenge_id,
        "creator_user_id": user.user_id,
        "name": challenge_data.name,
        "description": challenge_data.description,
        "start_date": challenge_data.start_date,
        "end_date": challenge_data.end_date,
        "is_public": challenge_data.is_public,
        "created_at": datetime.now(timezone.utc)
    }
    
    await db.challenges.insert_one(challenge)
    
    # Add initial activities if provided
    for activity_data in challenge_data.initial_activities:
        activity_id = f"ch_activity_{uuid.uuid4().hex[:12]}"
        challenge_activity = {
            "activity_id": activity_id,
            "challenge_id": challenge_id,
            "name": activity_data["name"],
            "color": activity_data.get("color", "#6366F1"),
            "icon": activity_data.get("icon", "target"),
            "added_by_user_id": user.user_id,
            "added_at": datetime.now(timezone.utc)
        }
        await db.challenge_activities.insert_one(challenge_activity)
    
    # Creator automatically joins with selected activities
    if challenge_data.initial_activities:
        activities = await db.challenge_activities.find(
            {"challenge_id": challenge_id},
            {"_id": 0}
        ).to_list(1000)
        
        participant = {
            "challenge_id": challenge_id,
            "user_id": user.user_id,
            "selected_activity_ids": [a["activity_id"] for a in activities],
            "joined_at": datetime.now(timezone.utc)
        }
        await db.challenge_participants.insert_one(participant)
    
    created_challenge = await db.challenges.find_one({"challenge_id": challenge_id}, {"_id": 0})
    if isinstance(created_challenge["created_at"], datetime):
        created_challenge["created_at"] = created_challenge["created_at"].isoformat()
    
    return created_challenge

@api_router.get("/challenges/{challenge_id}")
async def get_challenge_details(challenge_id: str, request: Request, session_token: Optional[str] = Cookie(None)):
    user = await get_current_user(request, session_token)
    
    challenge = await db.challenges.find_one({"challenge_id": challenge_id}, {"_id": 0})
    if not challenge:
        raise HTTPException(status_code=404, detail="Challenge not found")
    
    # Get all activities in this challenge
    activities = await db.challenge_activities.find(
        {"challenge_id": challenge_id},
        {"_id": 0}
    ).to_list(1000)
    
    for activity in activities:
        if isinstance(activity["added_at"], str):
            activity["added_at"] = datetime.fromisoformat(activity["added_at"])
        
        # Get user who added it
        added_by_user = await db.users.find_one({"user_id": activity["added_by_user_id"]}, {"_id": 0})
        activity["added_by_name"] = added_by_user["name"] if added_by_user else "Unknown"
    
    # Check if current user is participant
    participant = await db.challenge_participants.find_one(
        {"challenge_id": challenge_id, "user_id": user.user_id},
        {"_id": 0}
    )
    
    challenge["activities"] = activities
    challenge["is_participant"] = participant is not None
    challenge["user_selected_activities"] = participant["selected_activity_ids"] if participant else []
    
    if isinstance(challenge["created_at"], datetime):
        challenge["created_at"] = challenge["created_at"].isoformat()
    
    return challenge

@api_router.post("/challenges/{challenge_id}/join")
async def join_challenge(
    challenge_id: str,
    join_data: JoinChallengeRequest,
    request: Request,
    session_token: Optional[str] = Cookie(None)
):
    user = await get_current_user(request, session_token)
    
    challenge = await db.challenges.find_one({"challenge_id": challenge_id}, {"_id": 0})
    if not challenge:
        raise HTTPException(status_code=404, detail="Challenge not found")
    
    # Check if already joined
    existing = await db.challenge_participants.find_one({
        "challenge_id": challenge_id,
        "user_id": user.user_id
    })
    
    if existing:
        raise HTTPException(status_code=400, detail="Already joined this challenge")
    
    # Add new activities if provided
    new_activity_ids = []
    for activity_data in join_data.new_activities:
        activity_id = f"ch_activity_{uuid.uuid4().hex[:12]}"
        challenge_activity = {
            "activity_id": activity_id,
            "challenge_id": challenge_id,
            "name": activity_data["name"],
            "color": activity_data.get("color", "#6366F1"),
            "icon": activity_data.get("icon", "target"),
            "added_by_user_id": user.user_id,
            "added_at": datetime.now(timezone.utc)
        }
        await db.challenge_activities.insert_one(challenge_activity)
        new_activity_ids.append(activity_id)
    
    # Combine selected and new activities
    all_selected_ids = join_data.selected_activity_ids + new_activity_ids
    
    if not all_selected_ids:
        raise HTTPException(status_code=400, detail="Must select at least one activity")
    
    # Create participant record
    participant = {
        "challenge_id": challenge_id,
        "user_id": user.user_id,
        "selected_activity_ids": all_selected_ids,
        "joined_at": datetime.now(timezone.utc)
    }
    await db.challenge_participants.insert_one(participant)
    
    return {"message": "Joined challenge successfully", "selected_activities": len(all_selected_ids)}

@api_router.post("/challenges/{challenge_id}/activities")
async def add_activity_to_challenge(
    challenge_id: str,
    request: Request,
    session_token: Optional[str] = Cookie(None)
):
    user = await get_current_user(request, session_token)
    body = await request.json()
    
    # Check if user is participant
    participant = await db.challenge_participants.find_one({
        "challenge_id": challenge_id,
        "user_id": user.user_id
    })
    
    if not participant:
        raise HTTPException(status_code=403, detail="Must be a participant to add activities")
    
    activity_id = f"ch_activity_{uuid.uuid4().hex[:12]}"
    challenge_activity = {
        "activity_id": activity_id,
        "challenge_id": challenge_id,
        "name": body["name"],
        "color": body.get("color", "#6366F1"),
        "icon": body.get("icon", "target"),
        "added_by_user_id": user.user_id,
        "added_at": datetime.now(timezone.utc)
    }
    await db.challenge_activities.insert_one(challenge_activity)
    
    # Optionally add to user's selected activities
    if body.get("add_to_my_activities", False):
        await db.challenge_participants.update_one(
            {"challenge_id": challenge_id, "user_id": user.user_id},
            {"$addToSet": {"selected_activity_ids": activity_id}}
        )
    
    created_activity = await db.challenge_activities.find_one({"activity_id": activity_id}, {"_id": 0})
    if isinstance(created_activity["added_at"], datetime):
        created_activity["added_at"] = created_activity["added_at"].isoformat()
    
    return created_activity

@api_router.get("/challenges/{challenge_id}/leaderboard")
async def get_challenge_leaderboard(challenge_id: str, request: Request, session_token: Optional[str] = Cookie(None)):
    user = await get_current_user(request, session_token)
    
    challenge = await db.challenges.find_one({"challenge_id": challenge_id}, {"_id": 0})
    if not challenge:
        raise HTTPException(status_code=404, detail="Challenge not found")
    
    # Check if user is participant
    participant = await db.challenge_participants.find_one({
        "challenge_id": challenge_id,
        "user_id": user.user_id
    })
    
    if not participant:
        raise HTTPException(status_code=403, detail="Not a participant")
    
    start_date = challenge["start_date"]
    end_date = challenge["end_date"]
    
    # Get all participants
    participants = await db.challenge_participants.find(
        {"challenge_id": challenge_id},
        {"_id": 0}
    ).to_list(1000)
    
    leaderboard = []
    
    for p in participants:
        user_doc = await db.users.find_one({"user_id": p["user_id"]}, {"_id": 0})
        if not user_doc:
            continue
        
        # Get user's selected activities for this challenge
        selected_activity_ids = p["selected_activity_ids"]
        total_activities = len(selected_activity_ids)
        
        if total_activities == 0:
            continue
        
        # Count completed logs for user's selected activities
        logs = await db.challenge_logs.find({
            "challenge_id": challenge_id,
            "user_id": p["user_id"],
            "activity_id": {"$in": selected_activity_ids},
            "date": {"$gte": start_date, "$lte": end_date},
            "completed": True
        }, {"_id": 0}).to_list(10000)
        
        completed_count = len(logs)
        
        # Calculate percentage based on user's commitment
        # Total possible = number of selected activities * number of days
        start = datetime.fromisoformat(start_date)
        end = datetime.fromisoformat(end_date)
        total_days = (end - start).days + 1
        total_possible = total_activities * total_days
        
        completion_percentage = (completed_count / total_possible * 100) if total_possible > 0 else 0
        
        leaderboard.append({
            "user_id": p["user_id"],
            "name": user_doc["name"],
            "picture": user_doc.get("picture"),
            "completed_count": completed_count,
            "total_activities": total_activities,
            "completion_percentage": round(completion_percentage, 1)
        })
    
    leaderboard.sort(key=lambda x: x["completion_percentage"], reverse=True)
    
    return leaderboard

@api_router.post("/challenges/{challenge_id}/log")
async def log_challenge_activity(
    challenge_id: str,
    request: Request,
    session_token: Optional[str] = Cookie(None)
):
    user = await get_current_user(request, session_token)
    body = await request.json()
    activity_id = body.get("activity_id")
    date = body.get("date")
    
    if not activity_id or not date:
        raise HTTPException(status_code=400, detail="activity_id and date required")
    
    # Check if user is participant
    participant = await db.challenge_participants.find_one({
        "challenge_id": challenge_id,
        "user_id": user.user_id
    })
    
    if not participant:
        raise HTTPException(status_code=403, detail="Not a participant")
    
    if activity_id not in participant["selected_activity_ids"]:
        raise HTTPException(status_code=400, detail="Activity not in your selected activities")
    
    # Toggle completion
    existing_log = await db.challenge_logs.find_one({
        "challenge_id": challenge_id,
        "user_id": user.user_id,
        "activity_id": activity_id,
        "date": date
    }, {"_id": 0})
    
    if existing_log:
        new_completed = not existing_log["completed"]
        completed_at = datetime.now(timezone.utc) if new_completed else None
        
        await db.challenge_logs.update_one(
            {
                "challenge_id": challenge_id,
                "user_id": user.user_id,
                "activity_id": activity_id,
                "date": date
            },
            {"$set": {"completed": new_completed, "completed_at": completed_at}}
        )
        
        existing_log["completed"] = new_completed
        existing_log["completed_at"] = completed_at.isoformat() if completed_at else None
        return existing_log
    else:
        log_id = f"ch_log_{uuid.uuid4().hex[:12]}"
        new_log = {
            "log_id": log_id,
            "challenge_id": challenge_id,
            "user_id": user.user_id,
            "activity_id": activity_id,
            "date": date,
            "completed": True,
            "completed_at": datetime.now(timezone.utc)
        }
        
        await db.challenge_logs.insert_one(new_log)
        
        created_log = await db.challenge_logs.find_one({"log_id": log_id}, {"_id": 0})
        if isinstance(created_log["completed_at"], datetime):
            created_log["completed_at"] = created_log["completed_at"].isoformat()
        
        return created_log

@api_router.get("/challenges/{challenge_id}/analytics")
async def get_challenge_analytics(challenge_id: str, request: Request, session_token: Optional[str] = Cookie(None)):
    user = await get_current_user(request, session_token)
    
    challenge = await db.challenges.find_one({"challenge_id": challenge_id}, {"_id": 0})
    if not challenge:
        raise HTTPException(status_code=404, detail="Challenge not found")
    
    # Check if user is participant
    participant = await db.challenge_participants.find_one({
        "challenge_id": challenge_id,
        "user_id": user.user_id
    })
    
    if not participant:
        raise HTTPException(status_code=403, detail="Not a participant")
    
    start_date = challenge["start_date"]
    end_date = challenge["end_date"]
    
    # Get challenge activities
    activities = await db.challenge_activities.find(
        {"challenge_id": challenge_id},
        {"_id": 0}
    ).to_list(1000)
    
    # Get all participants
    participants = await db.challenge_participants.find(
        {"challenge_id": challenge_id},
        {"_id": 0}
    ).to_list(1000)
    
    total_participants = len(participants)
    
    # Get all logs for this challenge
    all_logs = await db.challenge_logs.find({
        "challenge_id": challenge_id,
        "completed": True
    }, {"_id": 0}).to_list(10000)
    
    # Activity breakdown - how many times each activity was completed
    activity_stats = {}
    for activity in activities:
        activity_logs = [log for log in all_logs if log["activity_id"] == activity["activity_id"]]
        activity_stats[activity["activity_id"]] = {
            "name": activity["name"],
            "color": activity["color"],
            "completion_count": len(activity_logs),
            "selected_by_count": sum(1 for p in participants if activity["activity_id"] in p["selected_activity_ids"])
        }
    
    # Daily progress - completion rate per day
    start = datetime.fromisoformat(start_date)
    end = datetime.fromisoformat(end_date)
    total_days = (end - start).days + 1
    
    daily_stats = []
    for i in range(min(total_days, 30)):  # Limit to 30 days for performance
        date = start + timedelta(days=i)
        date_str = date.strftime("%Y-%m-%d")
        
        day_logs = [log for log in all_logs if log["date"] == date_str]
        
        daily_stats.append({
            "date": date_str,
            "completed_count": len(day_logs)
        })
    
    # User's personal progress
    user_logs = [log for log in all_logs if log["user_id"] == user.user_id]
    user_total = len(participant["selected_activity_ids"]) * total_days
    user_completion_rate = (len(user_logs) / user_total * 100) if user_total > 0 else 0
    
    return {
        "challenge": challenge,
        "total_participants": total_participants,
        "total_activities": len(activities),
        "activity_breakdown": list(activity_stats.values()),
        "daily_progress": daily_stats,
        "user_progress": {
            "completed": len(user_logs),
            "total": user_total,
            "completion_rate": round(user_completion_rate, 1)
        }
    }

# Friends Endpoints
@api_router.get("/friends")
async def get_friends(request: Request, session_token: Optional[str] = Cookie(None)):
    user = await get_current_user(request, session_token)
    
    friends = await db.friends.find(
        {"user_id": user.user_id, "status": "accepted"},
        {"_id": 0}
    ).to_list(1000)
    
    friend_list = []
    for friend in friends:
        friend_user = await db.users.find_one({"user_id": friend["friend_user_id"]}, {"_id": 0})
        if friend_user:
            friend_list.append({
                "user_id": friend_user["user_id"],
                "name": friend_user["name"],
                "email": friend_user["email"],
                "picture": friend_user.get("picture")
            })
    
    return friend_list

@api_router.post("/friends/request")
async def send_friend_request(friend_req: FriendRequest, request: Request, session_token: Optional[str] = Cookie(None)):
    user = await get_current_user(request, session_token)
    
    friend_user = await db.users.find_one({"email": friend_req.friend_email}, {"_id": 0})
    if not friend_user:
        raise HTTPException(status_code=404, detail="User not found")
    
    if friend_user["user_id"] == user.user_id:
        raise HTTPException(status_code=400, detail="Cannot add yourself")
    
    existing = await db.friends.find_one({
        "user_id": user.user_id,
        "friend_user_id": friend_user["user_id"]
    })
    
    if existing:
        raise HTTPException(status_code=400, detail="Friend request already exists")
    
    friend_doc = {
        "user_id": user.user_id,
        "friend_user_id": friend_user["user_id"],
        "status": "accepted",
        "created_at": datetime.now(timezone.utc)
    }
    
    reverse_doc = {
        "user_id": friend_user["user_id"],
        "friend_user_id": user.user_id,
        "status": "accepted",
        "created_at": datetime.now(timezone.utc)
    }
    
    await db.friends.insert_one(friend_doc)
    await db.friends.insert_one(reverse_doc)
    
    return {"message": "Friend added", "friend": {
        "user_id": friend_user["user_id"],
        "name": friend_user["name"],
        "email": friend_user["email"],
        "picture": friend_user.get("picture")
    }}

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
