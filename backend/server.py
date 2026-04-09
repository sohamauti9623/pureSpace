from fastapi import FastAPI, APIRouter, HTTPException, Request, Response, UploadFile, File, BackgroundTasks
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
import base64
import replicate
import asyncio

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Replicate API
REPLICATE_API_TOKEN = os.environ.get('REPLICATE_API_TOKEN', '')

# Create the main app
app = FastAPI(title="PureSpace AI API")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ============== MODELS ==============

class User(BaseModel):
    user_id: str
    email: str
    name: str
    picture: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class SessionData(BaseModel):
    session_id: str

class RoomCreate(BaseModel):
    original_image: str  # Base64 encoded image
    name: Optional[str] = "Untitled Room"

class RoomResponse(BaseModel):
    room_id: str
    user_id: str
    name: str
    original_image: str
    cleaned_image: Optional[str] = None
    mask_image: Optional[str] = None
    status: str  # pending, processing, completed, failed
    error_message: Optional[str] = None
    created_at: datetime
    updated_at: datetime

class ProcessRequest(BaseModel):
    prompt: Optional[str] = "a clean, modern, minimalist room with professional furniture, hardwood floors, neutral colors, interior design magazine quality"

# ============== AUTH HELPERS ==============

async def get_current_user(request: Request) -> Optional[User]:
    """Get current user from session token (cookie or header)"""
    session_token = request.cookies.get("session_token")
    
    if not session_token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            session_token = auth_header.split(" ")[1]
    
    if not session_token:
        return None
    
    session_doc = await db.user_sessions.find_one(
        {"session_token": session_token},
        {"_id": 0}
    )
    
    if not session_doc:
        return None
    
    # Check expiry
    expires_at = session_doc.get("expires_at")
    if isinstance(expires_at, str):
        expires_at = datetime.fromisoformat(expires_at)
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at < datetime.now(timezone.utc):
        return None
    
    user_doc = await db.users.find_one(
        {"user_id": session_doc["user_id"]},
        {"_id": 0}
    )
    
    if not user_doc:
        return None
    
    return User(**user_doc)

async def require_auth(request: Request) -> User:
    """Require authentication - raise 401 if not authenticated"""
    user = await get_current_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return user

# ============== AUTH ENDPOINTS ==============

@api_router.post("/auth/session")
async def exchange_session(data: SessionData, response: Response):
    """Exchange session_id from Emergent Auth for a session_token"""
    try:
        async with httpx.AsyncClient() as client:
            resp = await client.get(
                "https://demobackend.emergentagent.com/auth/v1/env/oauth/session-data",
                headers={"X-Session-ID": data.session_id}
            )
            
            if resp.status_code != 200:
                raise HTTPException(status_code=401, detail="Invalid session")
            
            auth_data = resp.json()
            
            # Check if user exists
            existing_user = await db.users.find_one(
                {"email": auth_data["email"]},
                {"_id": 0}
            )
            
            if existing_user:
                user_id = existing_user["user_id"]
                # Update user info
                await db.users.update_one(
                    {"user_id": user_id},
                    {"$set": {
                        "name": auth_data["name"],
                        "picture": auth_data.get("picture")
                    }}
                )
            else:
                # Create new user
                user_id = f"user_{uuid.uuid4().hex[:12]}"
                await db.users.insert_one({
                    "user_id": user_id,
                    "email": auth_data["email"],
                    "name": auth_data["name"],
                    "picture": auth_data.get("picture"),
                    "created_at": datetime.now(timezone.utc)
                })
            
            # Create session
            session_token = auth_data.get("session_token", f"session_{uuid.uuid4().hex}")
            expires_at = datetime.now(timezone.utc) + timedelta(days=7)
            
            await db.user_sessions.insert_one({
                "user_id": user_id,
                "session_token": session_token,
                "expires_at": expires_at,
                "created_at": datetime.now(timezone.utc)
            })
            
            # Set cookie
            response.set_cookie(
                key="session_token",
                value=session_token,
                httponly=True,
                secure=True,
                samesite="none",
                path="/",
                max_age=7*24*60*60
            )
            
            user_doc = await db.users.find_one(
                {"user_id": user_id},
                {"_id": 0}
            )
            
            return {"success": True, "user": user_doc}
            
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Session exchange error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/auth/me")
async def get_me(request: Request):
    """Get current authenticated user"""
    user = await require_auth(request)
    return user.model_dump()

@api_router.post("/auth/logout")
async def logout(request: Request, response: Response):
    """Logout and clear session"""
    session_token = request.cookies.get("session_token")
    
    if session_token:
        await db.user_sessions.delete_one({"session_token": session_token})
    
    response.delete_cookie(
        key="session_token",
        path="/",
        secure=True,
        samesite="none"
    )
    
    return {"success": True}

# ============== ROOM PROCESSING ENDPOINTS ==============

@api_router.post("/rooms", response_model=RoomResponse)
async def create_room(room: RoomCreate, request: Request):
    """Create a new room for processing"""
    user = await require_auth(request)
    
    room_id = f"room_{uuid.uuid4().hex[:12]}"
    now = datetime.now(timezone.utc)
    
    room_doc = {
        "room_id": room_id,
        "user_id": user.user_id,
        "name": room.name,
        "original_image": room.original_image,
        "cleaned_image": None,
        "mask_image": None,
        "status": "pending",
        "error_message": None,
        "created_at": now,
        "updated_at": now
    }
    
    await db.rooms.insert_one(room_doc)
    
    return RoomResponse(**room_doc)

@api_router.post("/rooms/{room_id}/process")
async def process_room(room_id: str, process_req: ProcessRequest, request: Request, background_tasks: BackgroundTasks):
    """Start AI processing for a room"""
    user = await require_auth(request)
    
    room_doc = await db.rooms.find_one(
        {"room_id": room_id, "user_id": user.user_id},
        {"_id": 0}
    )
    
    if not room_doc:
        raise HTTPException(status_code=404, detail="Room not found")
    
    if room_doc["status"] == "processing":
        raise HTTPException(status_code=400, detail="Room is already being processed")
    
    # Update status to processing
    await db.rooms.update_one(
        {"room_id": room_id},
        {"$set": {"status": "processing", "updated_at": datetime.now(timezone.utc)}}
    )
    
    # Start background processing
    background_tasks.add_task(
        process_room_with_ai,
        room_id,
        room_doc["original_image"],
        process_req.prompt
    )
    
    return {"success": True, "message": "Processing started", "room_id": room_id}

async def process_room_with_ai(room_id: str, original_image: str, prompt: str):
    """Background task to process room with Replicate AI"""
    try:
        logger.info(f"Starting AI processing for room {room_id}")
        
        # Prepare image data
        if original_image.startswith("data:"):
            # Remove data URL prefix
            image_data = original_image.split(",")[1]
        else:
            image_data = original_image
        
        # Create data URI for Replicate
        data_uri = f"data:image/jpeg;base64,{image_data}"
        
        # Use SDXL Inpainting model for room transformation
        # This model can transform the entire room with a prompt
        logger.info("Running SDXL img2img transformation...")
        
        os.environ["REPLICATE_API_TOKEN"] = REPLICATE_API_TOKEN
        
        # Use stability-ai sdxl for image-to-image transformation
        output = replicate.run(
            "stability-ai/sdxl:7762fd07cf82c948538e41f63f77d685e02b063e37e496e96eefd46c929f9bdc",
            input={
                "image": data_uri,
                "prompt": prompt,
                "num_outputs": 1,
                "guidance_scale": 7.5,
                "prompt_strength": 0.7,
                "num_inference_steps": 30
            }
        )
        
        logger.info(f"SDXL output received: {type(output)}")
        
        # Get the result URL
        if isinstance(output, list) and len(output) > 0:
            result_url = output[0]
        else:
            result_url = str(output)
        
        logger.info(f"Result URL: {result_url}")
        
        # Download and convert to base64
        async with httpx.AsyncClient() as client:
            resp = await client.get(result_url)
            if resp.status_code == 200:
                cleaned_image = base64.b64encode(resp.content).decode('utf-8')
                
                # Update room with result
                await db.rooms.update_one(
                    {"room_id": room_id},
                    {"$set": {
                        "cleaned_image": cleaned_image,
                        "status": "completed",
                        "updated_at": datetime.now(timezone.utc)
                    }}
                )
                logger.info(f"Room {room_id} processing completed successfully")
            else:
                raise Exception(f"Failed to download result image: {resp.status_code}")
        
    except Exception as e:
        logger.error(f"Error processing room {room_id}: {e}")
        await db.rooms.update_one(
            {"room_id": room_id},
            {"$set": {
                "status": "failed",
                "error_message": str(e),
                "updated_at": datetime.now(timezone.utc)
            }}
        )

@api_router.get("/rooms/{room_id}", response_model=RoomResponse)
async def get_room(room_id: str, request: Request):
    """Get a specific room"""
    user = await require_auth(request)
    
    room_doc = await db.rooms.find_one(
        {"room_id": room_id, "user_id": user.user_id},
        {"_id": 0}
    )
    
    if not room_doc:
        raise HTTPException(status_code=404, detail="Room not found")
    
    return RoomResponse(**room_doc)

@api_router.get("/rooms", response_model=List[RoomResponse])
async def get_rooms(request: Request):
    """Get all rooms for current user"""
    user = await require_auth(request)
    
    rooms = await db.rooms.find(
        {"user_id": user.user_id},
        {"_id": 0}
    ).sort("created_at", -1).to_list(100)
    
    return [RoomResponse(**room) for room in rooms]

@api_router.delete("/rooms/{room_id}")
async def delete_room(room_id: str, request: Request):
    """Delete a room"""
    user = await require_auth(request)
    
    result = await db.rooms.delete_one(
        {"room_id": room_id, "user_id": user.user_id}
    )
    
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Room not found")
    
    return {"success": True}

# ============== HEALTH CHECK ==============

@api_router.get("/health")
async def health_check():
    return {"status": "healthy", "service": "PureSpace AI"}

# Include the router
app.include_router(api_router)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
