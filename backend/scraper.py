import arxiv
from sqlalchemy.orm import Session
import crud, schemas, models
from database import SessionLocal, engine
from models import Base
import openai
import os
from dotenv import load_dotenv
import requests
import json
from image_extractor import get_full_text_from_pdf

load_dotenv()

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY")
OPENAI_API_BASE = os.getenv("OPENAI_API_BASE")

client = None
if OPENAI_API_KEY:
    try:
        client = openai.OpenAI(api_key=OPENAI_API_KEY, base_url=OPENAI_API_BASE)
        print("✅ OpenAI client initialized")
    except Exception as e:
        print(f"❌ OpenAI client failed: {e}")
        client = None
else:
    print("OPENAI_API_KEY not found. AI summary feature will be disabled.")

def summarize_paper_with_openai(text: str) -> str:
    if not client:
        return json.dumps({"error": "AI summary not available (API key missing)."})
    try:
        prompt = f"""**任务背景**:
您是一位专业的AI研究员,现在需要为一位希望快速了解前沿技术动态的同事分析一篇AI领域的学术论文.您的分析需要深入浅出,既要保证专业性,又要让非该领域的专业人士也能轻松理解.

**您的任务**:
1.  **深入分析**: 请仔细阅读以下论文内容,进行深入、富有洞察力的分析.语言风格应既专业又通俗易懂.
2.  **结构化输出**: 以中文JSON对象格式返回分析结果,必须包含以下六个键: "research_background", "shortcomings_of_previous_methods", "advantages_of_proposed_method", "method_summary", "experiment_results", "insights".
3.  **富文本格式**: 在每个JSON键的值中,请务必使用Markdown格式来突出重点,例如 `**加粗**`, `*斜体*`, 以及使用 `-` 创建项目列表.
4.  **关键要求**: 在您的回答中,绝对不要使用任何形式的引号(例如: "", “”, 「」). 请改用Markdown的加粗 `**文本**` 或斜体 `*文本*` 来进行强调.
5.  **重要提示**: 针对每个键,请只提供该部分的内容,不要在内容中重复该部分的标题.

**内容指导**:
- **研究背景 (research_background)**: 详细介绍该论文所研究问题的背景、重要性以及当前面临的核心挑战.
- **现有方法的不足 (shortcomings_of_previous_methods)**: 详细阐述该研究领域先前工作的主要局限和挑战.
- **本文方法的优势 (advantages_of_proposed_method)**: 详细分析论文提出的新方法如何解决上述问题,以及其创新点和优越性.
- **方法总结 (method_summary)**: 简明扼要地概括论文提出的核心方法和关键技术.
- **实验结果 (experiment_results)**: 简要总结实验设置和主要发现,说明实验结果如何支持其方法.
- **启发与思考 (insights)**: 详细探讨该研究的潜在影响、应用前景以及对未来研究的启示.

**待分析的论文内容**:
{text}
"""
        response = client.chat.completions.create(
            model="gemini-2.5-flash",
            messages=[
                {"role": "user", "content": prompt}
            ],
            response_format={"type": "json_object"}
        )
        content = response.choices[0].message.content
        return content if content is not None else json.dumps({"error": "AI response was empty"})
    except Exception as e:
        print(f"Error summarizing with OpenAI: {e}")
        return json.dumps({"error": f"AI summary failed: {e}"})



def _process_and_create_paper(db: Session, result: arxiv.Result):
    """Helper function to process and create a single paper."""
    try:
        # 再次检查论文是否已存在（双重检查）
        existing_paper = crud.get_paper_by_arxiv_id(db, arxiv_id=result.entry_id)
        if existing_paper:
            return None
            
        # 下载PDF并提取文本
        try:
            pdf_url = result.pdf_url
            if not pdf_url:
                paper_text_content = ""
            else:
                pdf_response = requests.get(pdf_url, timeout=30)
                pdf_response.raise_for_status()
                pdf_bytes = pdf_response.content
                paper_text_content = get_full_text_from_pdf(pdf_bytes, max_pages=5)
        except requests.RequestException as e:
            print(f"PDF download failed for {result.entry_id}: {e}")
            paper_text_content = ""
        except Exception as e:
            print(f"PDF processing error for {result.entry_id}: {e}")
            paper_text_content = ""

        # 生成AI摘要
        text_to_summarize = f"Title: {result.title}\nAbstract: {result.summary}\n\n{paper_text_content}"
        try:
            ai_summary = summarize_paper_with_openai(text_to_summarize)
        except Exception as e:
            print(f"AI summary failed for {result.entry_id}: {e}")
            ai_summary = json.dumps({"error": f"AI summary failed: {e}"})

        # 创建论文数据
        pdf_url = result.pdf_url or ""  # 处理可能为None的pdf_url
        paper_data = schemas.PaperCreate(
            arxiv_id=result.entry_id,
            title=result.title,
            authors=", ".join(author.name for author in result.authors),
            summary=result.summary,
            pdf_url=pdf_url,
            published_date=result.published,
            ai_summary=ai_summary
        )
        
        try:
            created_paper = crud.create_paper(db=db, paper=paper_data)
            print(f"Added: {result.title[:50]}...")
            return created_paper
        except Exception as e:
            db.rollback() # Rollback the session after an error
            if "UNIQUE constraint failed" in str(e) or "arxiv_id" in str(e):
                pass  # 静默处理重复论文错误
            else:
                print(f"Database error for {result.entry_id}: {e}")
            return None
            
    except Exception as e:
        print(f"Unexpected error processing {result.entry_id}: {e}")
        try:
            db.rollback()
        except:
            pass
        return None

def scrape_until_new(min_new_papers: int = 20, max_to_check: int = 100):
    print(f"Starting scrape: looking for {min_new_papers} new papers, max {max_to_check} to check")
    
    # 使用集合来跟踪已经检查过的论文ID，避免重复处理
    checked_arxiv_ids = set()
    
    query = "cat:cs.AI OR cat:cs.LG OR cat:cs.CV OR cat:cs.CL OR cat:cs.NE"
    search = arxiv.Search(query=query, max_results=max_to_check, sort_by=arxiv.SortCriterion.SubmittedDate)

    new_papers_count = 0
    checked_papers_count = 0
    consecutive_existing_count = 0  # 连续遇到已存在论文的计数
    
    try:
        for result in search.results():
            # 如果连续遇到10篇已存在的论文，说明我们已经检查到了旧内容，可以停止
            if consecutive_existing_count >= 10:
                print(f"Stopping: found {consecutive_existing_count} consecutive existing papers")
                break
                
            # 避免重复检查相同的arxiv_id
            if result.entry_id in checked_arxiv_ids:
                continue
                
            checked_arxiv_ids.add(result.entry_id)
            
            db: Session = SessionLocal() # Get a new session for each paper
            try:
                checked_papers_count += 1
                db_paper = crud.get_paper_by_arxiv_id(db, arxiv_id=result.entry_id)
                if db_paper:
                    consecutive_existing_count += 1
                    continue
                
                # 重置连续存在计数，因为找到了新论文
                consecutive_existing_count = 0
                
                if _process_and_create_paper(db, result):
                    new_papers_count += 1

                if new_papers_count >= min_new_papers:
                    print(f"Target reached: found {new_papers_count} new papers")
                    return new_papers_count # Return immediately if min_new_papers are found
            except Exception as e:
                print(f"Error processing paper {result.entry_id}: {e}")
                # 继续处理下一篇论文，不因单个论文错误而中断整个流程
            finally:
                db.close() # Ensure session is closed
    except Exception as e:
        print(f"Search error: {e}")
    
    print(f"Scrape completed: checked {checked_papers_count}, found {new_papers_count} new papers")
    return new_papers_count

def scrape_arxiv(keywords: str = "", max_results: int = 10):
    Base.metadata.create_all(bind=engine)

    query = keywords if keywords else "cat:cs.AI OR cat:cs.LG OR cat:cs.CV OR cat:cs.CL OR cat:cs.NE"
    search = arxiv.Search(query=query, max_results=max_results, sort_by=arxiv.SortCriterion.SubmittedDate)

    for result in search.results():
        db: Session = SessionLocal() # Get a new session for each paper
        try:
            db_paper = crud.get_paper_by_arxiv_id(db, arxiv_id=result.entry_id)
            if db_paper:
                continue
            _process_and_create_paper(db, result)
        finally:
            db.close() # Ensure session is closed

if __name__ == "__main__":
    scrape_arxiv()
