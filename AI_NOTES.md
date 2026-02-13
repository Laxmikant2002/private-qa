# AI Usage Notes

- **What AI was used for**:
  - Generated boilerplate FastAPI code (ChatGPT)
  - Created HTML/JS skeleton
  - Refactored embedding logic
- **What I checked / changed**:
  - Reviewed all API routes for correctness
  - Added error handling for missing API key
  - Manual testing of chunking and source retrieval
- **LLM choice**: Switched from OpenAI to Hugging Face Inference Providers (OpenAI-compatible API) to allow zero‑cost hosting and demonstration.
  - Embeddings: Hash-based dummy embeddings (for testing; production should use sentence-transformers/all-MiniLM-L6-v2)
  - LLM: `meta-llama/Llama-3.2-3B-Instruct` (via HF router with OpenAI-compatible API)
- **Why**: No API credit required, unified OpenAI-compatible interface, access to 15+ inference providers, fully functional on Render's free tier. Dummy embeddings used temporarily due to installation issues with sentence-transformers.
