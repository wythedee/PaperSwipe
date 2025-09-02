from pydantic import BaseModel
from datetime import datetime
from typing import Optional

class PaperBase(BaseModel):
    arxiv_id: str
    title: str
    authors: str
    summary: str
    pdf_url: str
    published_date: datetime
    ai_summary: Optional[str] = None

class PaperCreate(PaperBase):
    pass

class Paper(PaperBase):
    id: int
    liked: bool
    read: bool
    is_favorite: bool

    class Config:
        orm_mode = True
