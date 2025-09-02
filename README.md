# PaperSwipe Project

This project consists of a FastAPI backend and a Next.js frontend.

## Setup

1.  **Clone the repository:**
    ```bash
    git clone <repository_url>
    cd PaperSwipe
    ```

2.  **Backend Setup (Python/FastAPI):**

    a.  **Create and activate a Conda environment:**
        ```bash
        conda create -n paperswipe-env python=3.12  # Or your preferred Python version
        conda activate paperswipe-env
        ```

    b.  **Install dependencies:**
        ```bash
        pip install -r backend/requirements.txt
        ```

    c.  **Environment Variables:**
        Create a `.env` file in the `backend/` directory based on `backend/.env.example`. This will likely include `OPENAI_API_KEY` and `OPENAI_API_BASE`.

3.  **Frontend Setup (Next.js):**

    a.  **Navigate to the frontend directory:**
        ```bash
        cd frontend
        ```

    b.  **Install dependencies:**
        ```bash
        npm install
        ```

    c.  **Return to the project root:**
        ```bash
        cd ..
        ```

## Running the Application

To run the application, you will need **two separate terminal windows**.

### Terminal 1: Start Backend Server

From the project root:

```bash
cd backend
conda run -n paperswipe-env python -u -m uvicorn main:app --host 0.0.0.0 --port 8002
```
or (recommended)
```bash
cd backend
conda activate paperswipe-env
uvicorn main:app --host 0.0.0.0 --port 8002
```

This will start the FastAPI backend on `http://localhost:8002` in the foreground. You will see real-time logs in this terminal. Press `Ctrl+C` to stop it.

### Terminal 2: Start Frontend Server

From the project root:

```bash
cd frontend
npm run dev
```

This will start the Next.js frontend (typically on `http://localhost:3000`) in the foreground. You will see real-time logs in this terminal. Press `Ctrl+C` to stop it.

## Troubleshooting `module 'fitz' has no attribute 'open'` error

If you encounter an error like `module 'fitz' has no attribute 'open'` during image extraction, it might indicate an issue with your `PyMuPDF` installation. Try reinstalling it in your `paperswipe-env`:

```bash
conda activate paperswipe-env
pip uninstall PyMuPDF fitz
pip install PyMuPDF
```
