from sqlalchemy.orm import Session
import models, schemas
from typing import Union

def get_paper(db: Session, paper_id: int):
    return db.query(models.Paper).filter(models.Paper.id == paper_id).first()

def get_paper_by_arxiv_id(db: Session, arxiv_id: str):
    return db.query(models.Paper).filter(models.Paper.arxiv_id == arxiv_id).first()

def get_one_unread_paper(db: Session):
    return db.query(models.Paper).filter(models.Paper.read == False).first()

def get_papers(db: Session, skip: int = 0, limit: int = 100, liked: Union[bool, None] = None, read: Union[bool, None] = None, is_favorite: Union[bool, None] = None):
    query = db.query(models.Paper)
    if liked is not None:
        query = query.filter(models.Paper.liked == liked)
    if read is not None:
        query = query.filter(models.Paper.read == read)
    if is_favorite is not None:
        query = query.filter(models.Paper.is_favorite == is_favorite)
    return query.offset(skip).limit(limit).all()

def create_paper(db: Session, paper: schemas.PaperCreate):
    db_paper = models.Paper(**paper.dict())
    db.add(db_paper)
    db.commit()
    db.refresh(db_paper)
    return db_paper

def update_paper_liked_status(db: Session, paper_id: int, liked: bool):
    db_paper = db.query(models.Paper).filter(models.Paper.id == paper_id).first()
    if db_paper:
        db_paper.liked = liked
        db.commit()
        db.refresh(db_paper)
    return db_paper

def update_paper_read_status(db: Session, paper_id: int, read: bool):
    db_paper = db.query(models.Paper).filter(models.Paper.id == paper_id).first()
    if db_paper:
        db_paper.read = read
        db.commit()
        db.refresh(db_paper)
    return db_paper

def update_paper_favorite_status(db: Session, paper_id: int, is_favorite: bool):
    db_paper = db.query(models.Paper).filter(models.Paper.id == paper_id).first()
    if db_paper:
        db_paper.is_favorite = is_favorite
        db.commit()
        db.refresh(db_paper)
    return db_paper
