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
    activity_ids: List[str]
    participant_user_ids: List[str]
    created_at: datetime

class ChallengeCreate(BaseModel):
    name: str
    description: str
    start_date: str
    end_date: str
    activity_ids: List[str]
    participant_user_ids: List[str] = []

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

# Challenges Endpoints
@api_router.get("/challenges")
async def get_challenges(request: Request, session_token: Optional[str] = Cookie(None)):
    user = await get_current_user(request, session_token)
    
    challenges = await db.challenges.find(
        {"participant_user_ids": user.user_id},
        {"_id": 0}
    ).to_list(1000)
    
    for challenge in challenges:
        if isinstance(challenge["created_at"], str):
            challenge["created_at"] = datetime.fromisoformat(challenge["created_at"])
    
    return challenges

@api_router.post("/challenges")
async def create_challenge(challenge_data: ChallengeCreate, request: Request, session_token: Optional[str] = Cookie(None)):
    user = await get_current_user(request, session_token)
    
    challenge_id = f"challenge_{uuid.uuid4().hex[:12]}"
    participant_ids = [user.user_id] + challenge_data.participant_user_ids
    
    challenge = {
        "challenge_id": challenge_id,
        "creator_user_id": user.user_id,
        "name": challenge_data.name,
        "description": challenge_data.description,
        "start_date": challenge_data.start_date,
        "end_date": challenge_data.end_date,
        "activity_ids": challenge_data.activity_ids,
        "participant_user_ids": list(set(participant_ids)),
        "created_at": datetime.now(timezone.utc)
    }
    
    await db.challenges.insert_one(challenge)
    
    # Get the challenge without the _id field to avoid ObjectId serialization issues
    created_challenge = await db.challenges.find_one({"challenge_id": challenge_id}, {"_id": 0})
    if isinstance(created_challenge["created_at"], datetime):
        created_challenge["created_at"] = created_challenge["created_at"].isoformat()
    
    return created_challenge

@api_router.get("/challenges/{challenge_id}/leaderboard")
async def get_challenge_leaderboard(challenge_id: str, request: Request, session_token: Optional[str] = Cookie(None)):
    user = await get_current_user(request, session_token)
    
    challenge = await db.challenges.find_one({"challenge_id": challenge_id}, {"_id": 0})
    if not challenge:
        raise HTTPException(status_code=404, detail="Challenge not found")
    
    if user.user_id not in challenge["participant_user_ids"]:
        raise HTTPException(status_code=403, detail="Not a participant")
    
    start_date = challenge["start_date"]
    end_date = challenge["end_date"]
    activity_ids = challenge["activity_ids"]
    
    leaderboard = []
    
    for participant_id in challenge["participant_user_ids"]:
        user_doc = await db.users.find_one({"user_id": participant_id}, {"_id": 0})
        if not user_doc:
            continue
        
        logs = await db.daily_logs.find({
            "user_id": participant_id,
            "activity_id": {"$in": activity_ids},
            "date": {"$gte": start_date, "$lte": end_date},
            "completed": True
        }, {"_id": 0}).to_list(10000)
        
        completed_count = len(logs)
        
        leaderboard.append({
            "user_id": participant_id,
            "name": user_doc["name"],
            "picture": user_doc.get("picture"),
            "completed_count": completed_count
        })
    
    leaderboard.sort(key=lambda x: x["completed_count"], reverse=True)
    
    return leaderboard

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
