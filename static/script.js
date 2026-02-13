// Global state
let isUploading = false;
let isAsking = false;

// DOM elements
const uploadZone = document.getElementById("uploadZone");
const fileInput = document.getElementById("fileInput");
const uploadStatus = document.getElementById("uploadStatus");
const docGrid = document.getElementById("docGrid");
const questionInput = document.getElementById("questionInput");
const askButton = document.getElementById("askButton");
const chatMessages = document.getElementById("chatMessages");

// Initialize
document.addEventListener("DOMContentLoaded", () => {
  setupDragAndDrop();
  setupKeyboardShortcuts();
  loadDocuments();
  loadHealth();
});

// Drag and Drop Setup
function setupDragAndDrop() {
  ["dragenter", "dragover", "dragleave", "drop"].forEach((eventName) => {
    uploadZone.addEventListener(eventName, preventDefaults, false);
  });

  ["dragenter", "dragover"].forEach((eventName) => {
    uploadZone.addEventListener(eventName, highlight, false);
  });

  ["dragleave", "drop"].forEach((eventName) => {
    uploadZone.addEventListener(eventName, unhighlight, false);
  });

  uploadZone.addEventListener("drop", handleDrop, false);
  uploadZone.addEventListener("click", () => fileInput.click());
  fileInput.addEventListener("change", handleFileSelect);
}

function preventDefaults(e) {
  e.preventDefault();
  e.stopPropagation();
}

function highlight() {
  uploadZone.classList.add("dragover");
}

function unhighlight() {
  uploadZone.classList.remove("dragover");
}

function handleDrop(e) {
  const dt = e.dataTransfer;
  const files = dt.files;
  handleFiles(files);
}

function handleFileSelect(e) {
  const files = e.target.files;
  handleFiles(files);
}

function handleFiles(files) {
  [...files].forEach(uploadFile);
}

// Upload Functions
async function uploadFile(file) {
  if (isUploading) return;

  isUploading = true;
  showLoading("Uploading document...");

  try {
    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch("/upload", {
      method: "POST",
      body: formData,
    });

    const data = await response.json();

    if (response.ok) {
      if (data.error) {
        showUploadError(data.error);
      } else {
        showUploadSuccess(
          `Success: ${data.filename} uploaded (${data.chunks} chunks)`,
        );
        loadDocuments();
      }
    } else {
      showUploadError("Upload failed: " + (data.error || "Unknown error"));
    }
  } catch (error) {
    showUploadError("Upload failed: " + error.message);
  } finally {
    isUploading = false;
    hideLoading();
  }
}

function showUploadSuccess(message) {
  uploadStatus.innerHTML = `<div class="success-message">${message}</div>`;
  setTimeout(() => (uploadStatus.innerHTML = ""), 3000);
}

function showUploadError(message) {
  uploadStatus.innerHTML = `<div class="error-message">${message}</div>`;
  setTimeout(() => (uploadStatus.innerHTML = ""), 5000);
}

// Document Management
async function loadDocuments() {
  try {
    const response = await fetch("/documents");
    const docs = await response.json();

    if (docs.length === 0) {
      docGrid.innerHTML = `
                <div class="empty-state">
                    <div class="empty-icon">[ ]</div>
                    <p>No documents yet</p>
                </div>
            `;
    } else {
      docGrid.innerHTML = docs.map((doc) => createDocumentCard(doc)).join("");
    }
  } catch (error) {
    console.error("Failed to load documents:", error);
  }
}

function createDocumentCard(doc) {
  return `
        <div class="document-card" data-id="${doc.id}">
            <div class="document-icon">[DOC]</div>
            <div class="document-info">
                <div class="document-name">${doc.filename}</div>
            </div>
            <button class="delete-button" onclick="deleteDocument(${doc.id})" title="Delete document">
                [X]
            </button>
        </div>
    `;
}

async function deleteDocument(id) {
  // Placeholder for delete functionality
  // Backend would need DELETE /documents/{id} endpoint
  alert("Delete functionality would require backend implementation");
}

// Q&A Functions
async function askQuestion() {
  const question = questionInput.value.trim();
  if (!question || isAsking) return;

  isAsking = true;
  showLoading("Thinking...");

  // Clear welcome message if present
  const welcomeMsg = chatMessages.querySelector(".welcome-message");
  if (welcomeMsg) {
    welcomeMsg.remove();
  }

  // Add user question to chat
  addMessage("user", question);
  questionInput.value = "";

  try {
    const response = await fetch("/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    });

    const data = await response.json();

    if (response.ok) {
      addMessage("assistant", data.answer, data.sources);
    } else {
      addMessage(
        "assistant",
        "Sorry, I encountered an error processing your question.",
      );
    }
  } catch (error) {
    addMessage(
      "assistant",
      "Sorry, I couldn't connect to the server. Please try again.",
    );
  } finally {
    isAsking = false;
    hideLoading();
  }
}

function addMessage(type, content, sources = null) {
  const messageDiv = document.createElement("div");
  messageDiv.className = `message ${type}-message`;

  if (type === "assistant") {
    messageDiv.innerHTML = `
            <div class="message-content">${content}</div>
            ${sources && sources.length > 0 ? createSourcesHTML(sources) : ""}
        `;
  } else {
    messageDiv.innerHTML = `<div class="message-content">${content}</div>`;
  }

  chatMessages.appendChild(messageDiv);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function createSourcesHTML(sources) {
  return `
        <div class="sources">
            <div class="sources-toggle" onclick="toggleSources(this)">
                <span class="sources-icon">[Sources]</span>
                <span class="sources-text">Show ${sources.length} source${sources.length > 1 ? "s" : ""}</span>
            </div>
            <div class="sources-content">
                ${sources
                  .map(
                    (source) => `
                    <div class="source-item">
                        <div class="source-header">
                            <span class="source-document">${source.document}</span>
                        </div>
                        <div class="source-snippet">${source.snippet}</div>
                    </div>
                `,
                  )
                  .join("")}
            </div>
        </div>
    `;
}

function toggleSources(element) {
  const content = element.nextElementSibling;
  const isExpanded = content.style.display === "block";

  content.style.display = isExpanded ? "none" : "block";
  element.querySelector(".sources-text").textContent = isExpanded
    ? `Show ${content.children.length} source${content.children.length > 1 ? "s" : ""}`
    : "Hide sources";
}

// Health Status
async function loadHealth() {
  try {
    const response = await fetch("/health");
    const data = await response.json();

    const statusElement = document.getElementById("health-status");
    const color = data.status === "healthy" ? "#10b981" : "#ef4444";
    const icon = data.status === "healthy" ? "[OK]" : "[ERROR]";

    statusElement.innerHTML = `
            <span style="color: ${color};">${icon}</span>
            <span>${data.status}</span>
        `;
    statusElement.className = `health-badge ${data.status}`;
  } catch (error) {
    document.getElementById("health-status").innerHTML =
      '<span style="color: #ef4444;">[ERROR] Offline</span>';
  }
}

// Utility Functions
function setupKeyboardShortcuts() {
  questionInput.addEventListener("keypress", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      askQuestion();
    }
  });
}

function showLoading(text) {
  askButton.disabled = true;
  // Add a typing indicator in chat
  const indicator = document.createElement("div");
  indicator.className = "message assistant-message typing-indicator";
  indicator.id = "typingIndicator";
  indicator.innerHTML = `<div class="message-content"><span class="dot-typing"></span></div>`;
  chatMessages.appendChild(indicator);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function hideLoading() {
  askButton.disabled = false;
  const indicator = document.getElementById("typingIndicator");
  if (indicator) indicator.remove();
}
