import { Router, Request, Response } from "express";
import { createAgentExecutor } from "../agent/agent";
import { HumanMessage, AIMessage } from "@langchain/core/messages";

const router = Router();

router.post("/chat", async (req: Request, res: Response) => {
  try {
    const { message, history } = req.body;

    if (!message || typeof message !== "string") {
      return res.status(400).json({
        error: "Invalid input",
        message: "The 'message' field is required and must be a string."
      });
    }

    // Verify API key is present before invoking the agent
    if (!process.env.OPENAI_API_KEY) {
      return res.status(500).json({
        error: "Configuration Error",
        message: "OPENAI_API_KEY is not defined in the server environment. Please configure it."
      });
    }

    const executor = createAgentExecutor();

    // Map the incoming history to LangChain messages
    const chatHistory = (history || []).map((msg: any) => {
      if (msg.role === "user") {
        return new HumanMessage(msg.content);
      } else {
        return new AIMessage(msg.content);
      }
    });

    console.log(`Processing agent request: "${message}"`);
    
    // Execute agent
    const response = await executor.invoke({
      input: message,
      chat_history: chatHistory,
    });

    // Parse intermediate steps for reasoning logs
    const steps = (response.intermediateSteps || []).map((step: any) => ({
      tool: step.action.tool,
      input: step.action.toolInput,
      output: step.observation,
      log: step.action.log
    }));

    return res.json({
      output: response.output,
      steps: steps,
    });

  } catch (error: any) {
    console.error("Error running agent route:", error);
    return res.status(500).json({
      error: "Agent Execution Error",
      message: error.message || "An unexpected error occurred during agent execution."
    });
  }
});

export default router;
