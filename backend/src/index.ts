import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import chatRouter from "./routes/chat";

// Load environment variables from .env file
dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Enable CORS for all requests, specifically allowing the React dev server (default port 5173)
app.use(cors({
  origin: "*", // Adjust in production to frontend domain
  methods: ["GET", "POST", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));

// Body parsing middleware
app.use(express.json());

// Routes
app.use("/api", chatRouter);

// Health check endpoint
app.get("/health", (req, res) => {
  res.json({
    status: "OK",
    uptime: process.uptime(),
    timestamp: new Date().toISOString()
  });
});

// Start express server
app.listen(PORT, () => {
  console.log(`=================================================`);
  console.log(`🤖 AI Agent backend server running on port ${PORT}`);
  console.log(`👉 API Endpoint: http://localhost:${PORT}/api/chat`);
  console.log(`👉 Health Check: http://localhost:${PORT}/health`);
  console.log(`=================================================`);
});
