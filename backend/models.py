from sqlalchemy import Column, Integer, String, Text, Boolean, DateTime
from sqlalchemy.ext.declarative import declarative_base

Base = declarative_base()

class Paper(Base):
    __tablename__ = "papers"

    id = Column(Integer, primary_key=True, index=True)
    arxiv_id = Column(String, unique=True, index=True)
    title = Column(String)
    authors = Column(Text)
    summary = Column(Text)
    pdf_url = Column(String)
    published_date = Column(DateTime)
    ai_summary = Column(Text, nullable=True)
    liked = Column(Boolean, default=False)
    read = Column(Boolean, default=False)
    is_favorite = Column(Boolean, default=False)
