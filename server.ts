import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

// Initialize Express
const app = express();
const PORT = 3000;

// Enable JSON body parsing with slightly larger limits for base64 image uploads
app.use(express.json({ limit: "25mb" }));

// In-memory store for encrypted rooms (Collaboration and multi-device sync)
interface SyncRoom {
  roomId: string;
  encryptedData: string; // client-side encrypted document
  updatedAt: number;
  version: number;
}
const syncRooms: Record<string, SyncRoom> = {};

// In-memory store for integrated image uploads to avoid sandboxed container disk issues
interface ImageUpload {
  id: string;
  mimeType: string;
  base64Data: string;
  filename: string;
}
const imageUploads: Record<string, ImageUpload> = {};

// Initialize Gemini SDK with telemetry header
let ai: GoogleGenAI | null = null;
try {
  if (process.env.GEMINI_API_KEY) {
    ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  } else {
    console.warn("GEMINI_API_KEY is not set. AI features (grammar check, autocomplete) will be unavailable.");
  }
} catch (err) {
  console.error("Error initializing GoogleGenAI SDK:", err);
}

// Helper to check for Gemini SDK
function getGeminiClient(): GoogleGenAI {
  if (!ai) {
    throw new Error("Gemini API key is not configured. Please supply GEMINI_API_KEY under Secrets.");
  }
  return ai;
}

// ----------------------------------------------------
// API ENDPOINTS
// ----------------------------------------------------

// 1. AI Grammar Checker API
app.post("/api/gemini/grammar", async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || typeof text !== "string") {
      return res.status(400).json({ error: "Text field is required" });
    }

    const client = getGeminiClient();
    const prompt = `Analyze the grammatical and stylistic structure of the following markdown. Point out spelling errors, serious grammatical slip-ups, or stylistic improvements. Return suggestions in a clean list format with details.
    
DOCUMENT:
${text}`;

    const response = await client.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "You are an elite copy-editor. Help proofread document text. Identify errors in spelling, syntax, style, or structure inside Markdown text. Offer concise suggest corrections. Return the structure strictly as a valid JSON array of objects, with: { \"original\": \"the error\", \"suggested\": \"the correction\", \"explanation\": \"reason\", \"type\": \"error\" | \"warning\" | \"style\" }.",
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              original: { type: Type.STRING },
              suggested: { type: Type.STRING },
              explanation: { type: Type.STRING },
              type: { type: Type.STRING }
            },
            required: ["original", "suggested", "explanation", "type"]
          }
        }
      }
    });

    const outputText = response.text || "[]";
    res.json({ results: JSON.parse(outputText) });
  } catch (error: any) {
    console.error("Error in AI Grammar Checker:", error);
    res.status(500).json({ error: error.message || "Failed to parse grammar feedback" });
  }
});

// 2. AI Autocomplete API
app.post("/api/gemini/autocomplete", async (req, res) => {
  try {
    const { markdownBeforeCursor, surroundingSentence } = req.body;
    if (typeof markdownBeforeCursor !== "string") {
      return res.status(400).json({ error: "markdownBeforeCursor field is required" });
    }

    const client = getGeminiClient();
    const prompt = `Based on this markdown context: "${markdownBeforeCursor.slice(-1200)}", generate a natural, short completion. Consider what word or words would naturally fit immediately following that cursor location. Be brief (1 to 8 words). Return ONLY the direct suggested text to append. Do not quote the suggestion, and do not provide explanations of any kind.`;

    const response = await client.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt,
      config: {
        systemInstruction: "You are an autocompletion utility inside a markdown text editor. Your job is to return immediately valid appendable text. Never talk to the user, never add explanations, and never introduce conversational commentary. Simply append the natural next letters/words.",
        temperature: 0.3,
      }
    });

    res.json({ autocomplete: response.text || "" });
  } catch (error: any) {
    console.error("Error in AI Autocomplete:", error);
    res.status(500).json({ error: error.message || "Autocomplete service failure" });
  }
});

// 3. Document Syncing: Room Creation
app.post("/api/sync/rooms", (req, res) => {
  try {
    const { encryptedData } = req.body;
    // Generate a secure 6-character room code (uppercase alphanumeric)
    const roomId = Math.random().toString(36).substring(2, 8).toUpperCase();
    
    syncRooms[roomId] = {
      roomId,
      encryptedData: encryptedData || "",
      updatedAt: Date.now(),
      version: 1,
    };

    res.json(syncRooms[roomId]);
  } catch (error: any) {
    res.status(500).json({ error: "Could not create sync room" });
  }
});

// 4. Document Syncing: Read Room
app.get("/api/sync/rooms/:roomId", (req, res) => {
  const { roomId } = req.params;
  const room = syncRooms[roomId.toUpperCase()];
  if (!room) {
    return res.status(404).json({ error: "Sync room not found" });
  }
  res.json(room);
});

// 5. Document Syncing: Write/Update Room
app.post("/api/sync/rooms/:roomId", (req, res) => {
  const { roomId } = req.params;
  const { encryptedData, version } = req.body;
  const upperRoomId = roomId.toUpperCase();
  
  let room = syncRooms[upperRoomId];
  if (!room) {
    // If it doesn't exist, we can register/create it
    room = {
      roomId: upperRoomId,
      encryptedData: encryptedData || "",
      updatedAt: Date.now(),
      version: version || 1,
    };
    syncRooms[upperRoomId] = room;
  } else {
    // Basic optimistic versioning to prevent sync conflicts
    if (version !== undefined && version < room.version) {
      return res.status(409).json({
        error: "Version conflict. Outdated change.",
        currentVersion: room.version,
        room
      });
    }
    
    room.encryptedData = encryptedData;
    room.updatedAt = Date.now();
    room.version = (version || room.version) + 1;
  }

  res.json(room);
});

// 6. Integrated Image Upload API
app.post("/api/upload", (req, res) => {
  try {
    const { base64Data, mimeType, filename } = req.body;
    if (!base64Data || !mimeType) {
      return res.status(400).json({ error: "base64Data and mimeType are required fields" });
    }

    const uploadId = "img_" + Math.random().toString(36).substring(2, 10);
    imageUploads[uploadId] = {
      id: uploadId,
      mimeType,
      base64Data,
      filename: filename || "uploaded_image.png"
    };

    // Return the URL to pull the image directly
    const uploadUrl = `/api/uploads/${uploadId}`;
    res.json({ url: uploadUrl, filename: filename || "uploaded_image.png" });
  } catch (error: any) {
    res.status(500).json({ error: "Failed to upload image" });
  }
});

// 7. Serves uploaded images as rich binaries
app.get("/api/uploads/:id", (req, res) => {
  const { id } = req.params;
  const payload = imageUploads[id];
  if (!payload) {
    return res.status(404).send("File not found");
  }

  try {
    const buffer = Buffer.from(payload.base64Data, "base64");
    res.contentType(payload.mimeType);
    res.send(buffer);
  } catch (err) {
    res.status(500).send("Error compiling raw image");
  }
});

// ----------------------------------------------------
// VITE OR STATIC FRONTEND SERVING
// ----------------------------------------------------
async function start() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Markdown Editor Server ready at http://localhost:${PORT}`);
  });
}

start();
