# Private Knowledge Q&A

Private Knowledge Q&A is my submission for **Problem statement A: Private Knowledge Q&A (your mini workspace)**.

> Build a web app where you can add documents, see them in a list, ask a question, get an answer, and see which document/snippet the answer came from.

This repo satisfies every bullet: upload documents (txt/pdf/doc/docx), render the list of uploaded docs, ask questions, return answers, and show the supporting document/snippet. It is a RAG-powered FastAPI app backed by FAISS and Hugging Face Inference Providers so you can run a private knowledge workspace for free.

## Features

- 📤 **Document Upload**: Drag & drop text files (.txt, .pdf, .doc, .docx)
- 📁 **Document Library**: View a living list of everything you have uploaded
- 💬 **Q&A Interface**: Ask questions about your documents
- 📚 **Source Attribution**: See exactly which document and text snippet provided the answer
- 🔍 **Health Monitoring**: Built-in health check endpoint
- 🎨 **Modern UI**: Responsive 2-column dashboard with glass-morphism design
- 💰 **Free**: Uses Hugging Face's free inference API (no API costs)

## Technology Stack

- **Backend**: FastAPI (Python async web framework)
- **Frontend**: Vanilla HTML/CSS/JavaScript with modern design
- **AI Model**: Meta Llama 3.2 3B Instruct (via Hugging Face Inference Providers)
- **Embeddings**: Hash-based dummy embeddings (384-dim for testing)
- **Vector Database**: FAISS (in-memory similarity search)
- **Deployment**: Render (free tier)

## Prerequisites

- Python 3.8 or higher
- A free Hugging Face account and API token

## Quick Start

### 1. Clone the Repository

```bash
git clone <your-repo-url>
cd private-qa
```

### 2. Set Up Virtual Environment

**Windows:**

```bash
python -m venv venv
venv\Scripts\activate
```

**macOS/Linux:**

```bash
python -m venv venv
source venv/bin/activate
```

### 3. Install Dependencies

```bash
pip install -r requirements.txt
```

### 4. Set Up Hugging Face Token

1. Create a free account at [Hugging Face](https://huggingface.co/join)
2. Go to [Settings > Access Tokens](https://huggingface.co/settings/tokens)
3. Create a new token with "Read" permissions
4. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
5. Edit `.env` and replace `your_huggingface_token_here` with your actual token:
   ```
   HF_TOKEN=hf_xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
   ```

### 5. Run the Application

You can run the server in two ways:

**Option 1 - Direct Python execution:**

```bash
python main.py
```

**Option 2 - Using uvicorn (recommended for production):**

```bash
uvicorn main:app --host 0.0.0.0 --port 8000
```

**Option 3 - With auto-reload for development:**

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### 6. Open in Browser

Navigate to: http://localhost:8000

## Usage

1. **Upload Documents**: Drag & drop text files into the upload zone on the left sidebar
2. **Ask Questions**: Type your question in the chat input on the right
3. **View Answers**: Get AI-powered responses with source attribution
4. **Check Health**: The health badge in the header shows system status

## API Endpoints

- `GET /` - Main application interface
- `POST /upload` - Upload document files
- `GET /documents` - List uploaded documents
- `POST /ask` - Ask questions and get answers
- `GET /health` - System health check

## Project Structure

```
private-qa/
├── main.py                 # FastAPI application
├── requirements.txt        # Python dependencies
├── .env.example           # Environment variables template
├── static/
│   ├── index.html         # Main UI
│   ├── style.css          # Modern styling
│   └── script.js          # Frontend logic
├── Procfile               # Render deployment
├── README.md              # This file
└── .gitignore            # Git ignore rules
```

## Deployment

### Render (Free)

1. Push your code to GitHub
2. Connect your GitHub repo to [Render](https://render.com)
3. Create a new Web Service with these settings:
   - **Runtime**: Python 3
   - **Build Command**: `pip install -r requirements.txt`
   - **Start Command**: `python main.py`
4. Add environment variable: `HF_TOKEN=your_token_here`
5. Deploy!

### Local Development

For development with hot reload:

```bash
python -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

## Troubleshooting

### Common Issues

**"HF_TOKEN not set" error:**

- Make sure your `.env` file exists and contains a valid Hugging Face token
- Token should start with `hf_`

**"Port already in use" error:**

- Another server is running on port 8000
- **Windows:** Run `netstat -ano | findstr :8000` to find the process, then `taskkill /PID <PID> /F`
- **macOS/Linux:** Run `lsof -ti:8000 | xargs kill -9`
- Or use a different port: `uvicorn main:app --host 0.0.0.0 --port 8001`

**Upload fails:**

- Check file size limits (default: 10MB)
- Ensure file is a supported format (.txt, .pdf, .doc, .docx)

**Slow responses:**

- First request may be slow due to model loading
- Subsequent requests will be faster

### Health Check

Visit `http://localhost:8000/health` to check system status. A healthy system returns:

```json
{
  "status": "healthy",
  "backend": "ok",
  "vector_db": "faiss in-memory",
  "llm": "huggingface",
  "embeddings": "dummy (hash-based)",
  "error": null
}
```

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License

This project is open source and available under the MIT License.

## Support

For issues or questions:

- Check the troubleshooting section above
- Review the code comments for implementation details
- Test with the health endpoint to diagnose problems
