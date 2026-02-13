import os
import io
import numpy as np
from fastapi import FastAPI, UploadFile, File
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from openai import OpenAI
import faiss
from dotenv import load_dotenv
from typing import List, Dict
import PyPDF2
from docx import Document

load_dotenv()
hf_token = os.getenv("HF_TOKEN")

# Initialize OpenAI client with Hugging Face router
client = OpenAI(
    base_url="https://router.huggingface.co/v1",
    api_key=hf_token,
)

from contextlib import asynccontextmanager

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    if not hf_token:
        print("⚠️  HF_TOKEN not set – embedding & LLM calls will fail.")
    yield
    # Shutdown (if needed)

app = FastAPI(lifespan=lifespan)

app.mount("/static", StaticFiles(directory="static"), name="static")

# In‑memory storage
documents: List[Dict] = []          # {id, filename, content, chunks, ...}
index = None
chunk_texts = []

def extract_text_from_pdf(content):
    """Extract text from PDF file content"""
    pdf_reader = PyPDF2.PdfReader(io.BytesIO(content))
    text = ""
    for page in pdf_reader.pages:
        text += page.extract_text() + "\n"
    return text

def extract_text_from_docx(content):
    """Extract text from DOCX file content"""
    doc = Document(io.BytesIO(content))
    text = ""
    for paragraph in doc.paragraphs:
        text += paragraph.text + "\n"
    return text

def embed_texts(texts):
    # Dummy embeddings for testing (random vectors)
    # Replace with proper embeddings when dependencies are installed
    import hashlib
    embeddings = []
    for text in texts:
        # Create a simple hash-based embedding (384 dimensions like MiniLM)
        hash_obj = hashlib.md5(text.encode())
        hash_bytes = hash_obj.digest()
        # Extend to 384 dimensions by repeating and truncating
        extended = (hash_bytes * 10)[:384*4]  # 4 bytes per float
        vector = []
        for i in range(0, len(extended), 4):
            # Convert 4 bytes to float (simplified)
            val = int.from_bytes(extended[i:i+4], 'little') / (2**32 - 1)
            vector.append(val * 2 - 1)  # normalize to [-1, 1]
        embeddings.append(vector[:384])  # ensure 384 dimensions
    return embeddings

@app.get("/", response_class=HTMLResponse)
async def read_root():
    with open("static/index.html") as f:
        return f.read()

@app.get("/health")
async def health():
    # Check Hugging Face Inference Providers, DB, backend
    ok = True
    error_msg = None
    try:
        # Test embeddings (dummy for now)
        embed_texts(["test"])
        
        # Test LLM via OpenAI-compatible API
        client.chat.completions.create(
            model="meta-llama/Llama-3.2-3B-Instruct",
            messages=[{"role": "user", "content": "test"}],
            max_tokens=5
        )
    except Exception as e:
        ok = False
        error_msg = str(e)
        print(f"Health check error: {error_msg}")
    return {
        "status": "healthy" if ok else "unhealthy",
        "backend": "ok",
        "vector_db": "faiss in‑memory",
        "llm": "huggingface",
        "embeddings": "dummy (hash-based)",
        "error": error_msg if error_msg else None
    }

@app.post("/upload")
async def upload_file(file: UploadFile = File(...)):
    content = await file.read()
    filename = file.filename.lower()

    try:
        if filename.endswith('.txt'):
            text = content.decode("utf-8")
        elif filename.endswith('.pdf'):
            text = extract_text_from_pdf(content)
        elif filename.endswith(('.docx', '.doc')):
            text = extract_text_from_docx(content)
        else:
            return {"error": f"Unsupported file type: {file.filename}. Please upload .txt, .pdf, or .docx files."}
    except Exception as e:
        return {"error": f"Failed to process file '{file.filename}': {str(e)}"}

    # Simple chunking – split by paragraphs
    chunks = [p for p in text.split("\n\n") if p.strip()]

    doc_id = len(documents)
    doc = {
        "id": doc_id,
        "filename": file.filename,
        "content": text,
        "chunks": chunks
    }
    documents.append(doc)

    # Update vector index
    global index, chunk_texts
    new_chunks = chunks
    if new_chunks:
        new_embeddings = embed_texts(new_chunks)
        dim = len(new_embeddings[0])
        if index is None:
            index = faiss.IndexFlatL2(dim)
        index.add(np.array(new_embeddings).astype('float32'))
        chunk_texts.extend(new_chunks)

    return {"filename": file.filename, "chunks": len(chunks)}

@app.get("/documents")
async def list_documents():
    return [{"id": d["id"], "filename": d["filename"]} for d in documents]

class Question(BaseModel):
    question: str

@app.post("/ask")
async def ask(q: Question):
    if index is None or not chunk_texts:
        return {"answer": "No documents uploaded yet. Please upload a document first.", "sources": []}
    
    try:
        # 1. Embed question
        q_emb = embed_texts([q.question])[0]
        q_vec = np.array([q_emb]).astype('float32')
        
        # 2. Search top 3 chunks
        k = min(3, len(chunk_texts))
        distances, search_indices = index.search(q_vec, k)
        
        # 3. Prepare context
        context_chunks = [chunk_texts[i] for i in search_indices[0]]
        context = "\n---\n".join(context_chunks)
        
        # 4. Ask Hugging Face LLM via OpenAI-compatible API
        prompt = f"""Answer the question based only on the context below.
If the answer cannot be found, say "I don't know".

Context:
{context}

Question: {q.question}
"""
        
        try:
            completion = client.chat.completions.create(
                model="meta-llama/Llama-3.2-3B-Instruct",
                messages=[
                    {"role": "system", "content": "You are a helpful assistant that answers questions based only on the provided context."},
                    {"role": "user", "content": prompt}
                ],
                max_tokens=300,
                temperature=0.1
            )
            answer = completion.choices[0].message.content.strip()
        except Exception as e:
            answer = f"Error generating answer: {str(e)}"
        
        # 5. Build sources (document + chunk snippet)
        sources = []
        for i in search_indices[0]:
            chunk = chunk_texts[i]
            for doc in documents:
                if chunk in doc["chunks"]:
                    sources.append({
                        "document": doc["filename"],
                        "snippet": chunk[:200] + ("..." if len(chunk) > 200 else "")
                    })
                    break
        
        return {"answer": answer, "sources": sources}
    except Exception as e:
        return {"answer": f"Error processing question: {str(e)}", "sources": []}

if __name__ == "__main__":
    import uvicorn
    import subprocess
    import socket

    port = 8000

    # Auto-kill whatever is using port 8000 so we never get the error
    def free_port(p):
        try:
            result = subprocess.run(
                ["netstat", "-ano"],
                capture_output=True, text=True
            )
            for line in result.stdout.splitlines():
                if f":{p}" in line and "LISTENING" in line:
                    pid = line.strip().split()[-1]
                    subprocess.run(["taskkill", "/PID", pid, "/F"],
                                   capture_output=True)
                    print(f"Killed old process on port {p} (PID {pid})")
        except Exception:
            pass

    # Check if port is busy, if so kill it
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        if s.connect_ex(("localhost", port)) == 0:
            print(f"Port {port} is busy. Freeing it...")
            free_port(port)
            import time; time.sleep(1)

    print(f"\n  Open in browser: http://localhost:{port}\n")
    uvicorn.run(app, host="0.0.0.0", port=port)