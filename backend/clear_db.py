from database import SessionLocal, engine, Base
from models import Paper

def clear_papers_table():
    Base.metadata.create_all(bind=engine) # Ensure tables exist
    db = SessionLocal()
    try:
        num_deleted = db.query(Paper).delete()
        db.commit()
        print(f"Successfully deleted {num_deleted} papers from the database.")
    except Exception as e:
        db.rollback()
        print(f"Error clearing papers table: {e}")
    finally:
        db.close()

if __name__ == "__main__":
    clear_papers_table()