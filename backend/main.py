import os
from urllib.parse import urlparse
import requests
from fastapi import FastAPI, Depends, HTTPException, Response
from sqlalchemy.orm import Session
import crud, models, schemas, scraper
from fastapi import BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from database import SessionLocal, engine
from typing import Union, List
from fastapi.staticfiles import StaticFiles
from image_extractor import extract_images_from_pdf
from pydantic import BaseModel # Import BaseModel
import openai # Import openai
import time
from threading import Lock

# Initialize OpenAI client (copy from scraper.py to ensure it's available here)
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
OPENAI_API_BASE = os.getenv("OPENAI_API_BASE")

client = None
if OPENAI_API_KEY:
    try:
        client = openai.OpenAI(api_key=OPENAI_API_KEY, base_url=OPENAI_API_BASE)
        print("✅ OpenAI API客户端初始化成功 (main.py)")
    except Exception as e:
        print(f"❌ OpenAI API客户端初始化失败 (main.py): {e}")
        client = None
else:
    print("OPENAI_API_KEY not found. AI Q&A feature will be disabled.")

# 添加爬虫缓存机制，避免短时间内重复触发
last_scrape_time = 0
scrape_lock = Lock()
SCRAPE_COOLDOWN = 60  # 5分钟的冷却时间（秒）

models.Base.metadata.create_all(bind=engine)

app = FastAPI()

app.mount("/static", StaticFiles(directory="static"), name="static")

origins = ["http://localhost", "http://localhost:3000"]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

# Pydantic model for the ask request body
class AskRequest(BaseModel):
    question: str
    chat_history: List[dict] = [] # Add chat history

@app.get("/papers/", response_model=Union[List[schemas.Paper], dict])
def read_papers(db: Session = Depends(get_db)):
    global last_scrape_time
    
    # First, try to get one unread paper
    paper = crud.get_one_unread_paper(db)
    if paper:
        return [paper]

    # Check if we should trigger a scrape (avoid frequent scraping)
    current_time = time.time()
    should_scrape = False
    
    with scrape_lock:
        if current_time - last_scrape_time > SCRAPE_COOLDOWN:
            should_scrape = True
            last_scrape_time = current_time
    
    if should_scrape:
        print("No unread papers found, triggering scraper...")
        try:
            new_papers_count = scraper.scrape_until_new(min_new_papers=20, max_to_check=50)
        except Exception as e:
            print(f"Scraping failed: {e}")
            # 如果爬取失败，重置时间戳允许下次重试
            with scrape_lock:
                last_scrape_time = 0
    
        # Try to get an unread paper again after scraping
        paper = crud.get_one_unread_paper(db)
        if paper:
            return [paper]
    else:
        print(f"Scraping skipped, last scrape {int(current_time - last_scrape_time)}s ago")

    # If still no unread papers, it means all have been read or no new papers were found
    return {"message": "all_read"}

@app.get("/papers/all", response_model=list[schemas.Paper])
def read_all_papers(skip: int = 0, limit: int = 10, liked: Union[bool, None] = None, read: Union[bool, None] = None, is_favorite: Union[bool, None] = None, db: Session = Depends(get_db)):
    papers = crud.get_papers(db, skip=skip, limit=limit, liked=liked, read=read, is_favorite=is_favorite)
    return papers

@app.get("/papers/{paper_id}/images", response_model=List[str])
def get_paper_images(paper_id: int, db: Session = Depends(get_db)):
    db_paper = crud.get_paper(db, paper_id=paper_id)
    if db_paper is None:
        raise HTTPException(status_code=404, detail="Paper not found")
    
    pdf_url = db_paper.arxiv_id.replace("abs", "pdf")
    
    try:
        response = requests.get(pdf_url, timeout=30)
        response.raise_for_status()
        pdf_bytes = response.content
        pdf_filename_prefix = os.path.splitext(os.path.basename(urlparse(pdf_url).path))[0]
        image_urls = extract_images_from_pdf(pdf_bytes, pdf_filename_prefix, n=3)
    except requests.RequestException as e:
        print(f"Failed to download PDF for image extraction: {e}")
        image_urls = []

    return image_urls

@app.patch("/papers/{paper_id}/like", response_model=schemas.Paper)
def update_paper_like(paper_id: int, liked: bool, db: Session = Depends(get_db)):
    db_paper = crud.update_paper_liked_status(db, paper_id=paper_id, liked=liked)
    if db_paper is None:
        raise HTTPException(status_code=404, detail="Paper not found")
    crud.update_paper_read_status(db, paper_id=paper_id, read=True)
    return db_paper

@app.patch("/papers/{paper_id}/favorite", response_model=schemas.Paper)
def update_paper_favorite(paper_id: int, status: bool, db: Session = Depends(get_db)):
    db_paper = crud.update_paper_favorite_status(db, paper_id=paper_id, is_favorite=status)
    if db_paper is None:
        raise HTTPException(status_code=404, detail="Paper not found")
    return db_paper

@app.post("/papers/{paper_id}/ask")
def ask_paper_ai(paper_id: int, request: AskRequest, db: Session = Depends(get_db)):
    if not client:
        raise HTTPException(status_code=503, detail="AI service not available (API key missing).")

    db_paper = crud.get_paper(db, paper_id=paper_id)
    if db_paper is None:
        raise HTTPException(status_code=404, detail="Paper not found")
    
    # Combine AI summary and original abstract for context
    context = f"AI Summary:\n{db_paper.ai_summary}\n\nOriginal Abstract:\n{db_paper.summary}"
    
    try:
        # Prepare chat history with role normalization and system prompt first
        messages = []

        # System instruction goes first
        system_content = (
            "You are an expert research assistant. Answer the user's question based on the provided "
            "paper context and your general knowledge. Do not invent information; if you cannot answer, "
            "state that. Be concise and helpful. Respond in Chinese.\n\nPaper Context:\n"
            f"{context}"
        )
        messages.append({"role": "system", "content": system_content})

        # Normalize incoming chat history: map 'ai' -> 'assistant'
        for msg in request.chat_history:
            role = msg.get("role")
            content = msg.get("content", "")
            if not content:
                continue
            if role == "ai" or role == "assistant":
                mapped_role = "assistant"
            elif role == "user":
                mapped_role = "user"
            elif role == "system":
                mapped_role = "system"
            else:
                # Skip unknown roles to avoid provider errors
                continue
            messages.append({"role": mapped_role, "content": content})

        # Add current user question at the end
        messages.append({"role": "user", "content": request.question})

        response = client.chat.completions.create(
            model="gemini-2.5-flash",  # Using the specified model
            messages=messages,
        )
        return {"answer": response.choices[0].message.content}
    except Exception as e:
        print(f"Error asking AI: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to get AI answer: {e}")

@app.post("/scrape-papers/")
def trigger_scrape(background_tasks: BackgroundTasks, keywords: str = "", max_results: int = 10):
    background_tasks.add_task(scraper.scrape_arxiv, keywords=keywords, max_results=max_results)
    return {"message": "Scraping initiated in background."}

@app.post("/scrape-papers/force")
def force_scrape_papers(force: bool = True, db: Session = Depends(get_db)):
    """强制触发爬虫，忽略冷却时间限制"""
    global last_scrape_time
    
    if force:
        print("Force scraping triggered")
        with scrape_lock:
            last_scrape_time = 0  # 重置冷却时间
        
        try:
            new_papers_count = scraper.scrape_until_new(min_new_papers=1, max_to_check=50)
            
            # 更新最后爬取时间
            with scrape_lock:
                last_scrape_time = time.time()
                
            return {
                "message": f"Force scraping completed. Found {new_papers_count} new papers.",
                "new_papers_count": new_papers_count
            }
        except Exception as e:
            print(f"Force scraping failed: {e}")
            return {
                "message": f"Force scraping failed: {e}",
                "new_papers_count": 0
            }
    else:
        return {"message": "Force parameter must be true to trigger scraping."}