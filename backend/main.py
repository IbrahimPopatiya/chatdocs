from fastapi import FastAPI, Depends, HTTPException, status, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import List, Optional
from datetime import timedelta
import models
import schemas
from database import engine, get_db, init_db
from auth import (
    verify_password,
    get_password_hash,
    create_access_token,
    get_current_active_user,
    ACCESS_TOKEN_EXPIRE_MINUTES
)
from chat_service import ChatService
import os
from pathlib import Path
from starlette.responses import FileResponse
import mimetypes

# Initialize database

app = FastAPI(title="AI Chatbot API")

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],  # Vite default port
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Create uploads directory if it doesn't exist
UPLOAD_DIR = Path("uploads")
UPLOAD_DIR.mkdir(exist_ok=True)

# Initialize chat service
chat_service = ChatService()

@app.post("/token", response_model=schemas.Token)
async def login_for_access_token(
    form_data: OAuth2PasswordRequestForm = Depends(),
    db: Session = Depends(get_db)
):
    user = db.query(models.User).filter(models.User.username == form_data.username).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": user.username}, expires_delta=access_token_expires
    )
    return {"access_token": access_token, "token_type": "bearer"}

@app.post("/users/", response_model=schemas.User)
def create_user(user: schemas.UserCreate, db: Session = Depends(get_db)):
    db_user = db.query(models.User).filter(models.User.email == user.email).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    db_user = db.query(models.User).filter(models.User.username == user.username).first()
    if db_user:
        raise HTTPException(status_code=400, detail="Username already taken")
    
    hashed_password = get_password_hash(user.password)
    db_user = models.User(
        email=user.email,
        username=user.username,
        hashed_password=hashed_password
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

@app.get("/users/me/", response_model=schemas.User)
async def read_users_me(current_user: models.User = Depends(get_current_active_user)):
    return current_user

@app.post("/conversations/", response_model=schemas.Conversation)
async def create_conversation(
    conversation: schemas.ConversationCreate,
    current_user: models.User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    db_conversation = models.Conversation(
        title=conversation.title,
        user_id=current_user.id
    )
    db.add(db_conversation)
    db.commit()
    db.refresh(db_conversation)
    return db_conversation

@app.get("/conversations/", response_model=List[schemas.Conversation])
async def get_conversations(
    current_user: models.User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    result = db.query(models.Conversation).filter(
        models.Conversation.user_id == current_user.id
    ).order_by(models.Conversation.updated_at.desc()).all()
    print(result)
    return result

@app.post("/chat/", response_model=schemas.Message)
async def chat(
    chat_request: schemas.ChatRequest,
    current_user: models.User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    image_url = None
    if chat_request.file_id:
        db_file = db.query(models.File).filter(
            models.File.id == chat_request.file_id,
            models.File.user_id == current_user.id
        ).first()
        if not db_file:
            raise HTTPException(status_code=404, detail="File not found or access denied")
        
        # Construct the full URL for the image. Assuming backend is accessible at localhost:8000
        # and files are served from /files/{file_id}/download
        image_url = f"http://localhost:8000/files/{db_file.id}/download"
        print(f"Image URL for chat: {image_url}")

    # Create new conversation if none specified
    if not chat_request.conversation_id:
        title = chat_service.generate_conversation_title(chat_request.message)
        conversation = models.Conversation(
            title=title,
            user_id=current_user.id
        )
        db.add(conversation)
        db.commit()
        db.refresh(conversation)
        chat_request.conversation_id = conversation.id

    # Save user message
    user_message = models.Message(
        content=chat_request.message,
        is_user=True,
        conversation_id=chat_request.conversation_id,
        image_url=image_url # Save image_url with user message
    )
    db.add(user_message)
    
    # Update conversation's updated_at timestamp
    conversation = db.query(models.Conversation).filter(
        models.Conversation.id == chat_request.conversation_id
    ).first()
    conversation.updated_at = func.now()
    
    db.commit()
    db.refresh(user_message)

    # Get conversation history
    conversation_history = db.query(models.Message).filter(
        models.Message.conversation_id == chat_request.conversation_id
    ).all()

    # Get AI response
    ai_response = await chat_service.get_chat_response(
        user_message=chat_request.message,
        conversation_history=[msg.to_dict() for msg in conversation_history],
        image_url=image_url # Pass image_url to chat service
    )

    # Save AI response
    ai_message = models.Message(
        content=ai_response["content"],
        is_user=False,
        conversation_id=chat_request.conversation_id
    )
    db.add(ai_message)
    db.commit()
    db.refresh(ai_message)

    return ai_message

@app.get("/conversations/{conversation_id}/messages/", response_model=List[schemas.Message])
async def get_conversation_messages(
    conversation_id: int,
    current_user: models.User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    conversation = db.query(models.Conversation).filter(
        models.Conversation.id == conversation_id,
        models.Conversation.user_id == current_user.id
    ).first()
    
    if not conversation:
        raise HTTPException(status_code=404, detail="Conversation not found")
    
    return db.query(models.Message).filter(
        models.Message.conversation_id == conversation_id
    ).all()

@app.post("/upload/", response_model=schemas.FileUpload)
async def upload_file(
    file: UploadFile = File(...),
    current_user: models.User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    try:
        # Create a safe filename
        safe_filename = f"{current_user.id}_{file.filename}"
        file_path = UPLOAD_DIR / safe_filename
        
        # Save the file
        with open(file_path, "wb") as buffer:
            content = await file.read()
            buffer.write(content)
        
        # Create file record in database
        db_file = models.File(
            filename=file.filename,
            file_path=str(file_path),
            user_id=current_user.id
        )
        db.add(db_file)
        db.commit()
        db.refresh(db_file)
        
        return db_file
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))

@app.get("/files/", response_model=List[schemas.FileUpload])
async def get_user_files(
    current_user: models.User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    files = db.query(models.File).filter(
        models.File.user_id == current_user.id
    ).order_by(models.File.uploaded_at.desc()).all()
    return files

@app.get("/files/{file_id}/download")
async def download_file(
    file_id: int,
    current_user: models.User = Depends(get_current_active_user),
    db: Session = Depends(get_db)
):
    print(f"Attempting to download file with ID: {file_id}")
    db_file = db.query(models.File).filter(
        models.File.id == file_id,
        models.File.user_id == current_user.id
    ).first()

    if not db_file:
        print(f"File with ID {file_id} not found in DB or access denied for user {current_user.id}")
        raise HTTPException(status_code=404, detail="File not found or access denied")
    
    file_path = Path(db_file.file_path)
    if not file_path.exists():
        print(f"Physical file not found at path: {file_path}")
        raise HTTPException(status_code=404, detail="File not found on server")

    # Determine media type dynamically
    media_type, _ = mimetypes.guess_type(file_path.name)
    if not media_type:
        media_type = "application/octet-stream" # Default to binary if type cannot be guessed
    
    print(f"Serving file '{db_file.filename}' (ID: {file_id}) from path: {file_path} with media type: {media_type}")
    return FileResponse(
        path=file_path,
        filename=db_file.filename,
        media_type=media_type
    )

if __name__ == "__main__":
    import uvicorn
    init_db()
    uvicorn.run(app, host="0.0.0.0", port=8000) 