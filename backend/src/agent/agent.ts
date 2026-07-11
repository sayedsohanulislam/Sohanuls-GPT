import { ChatOpenAI } from "@langchain/openai";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { createToolCallingAgent, AgentExecutor } from "@langchain/classic/agents";
import { getTools } from "./tools";
import { getAgentPrompt } from "./prompts";

export const createAgentExecutor = () => {
  const apiKey = process.env.OPENAI_API_KEY;
  
  if (!apiKey) {
    console.warn("WARNING: OPENAI_API_KEY is not defined in .env. Agent requests will fail until it is provided.");
  }

  const modelName = process.env.OPENAI_MODEL || process.env.OPENAI_MODEL_NAME || "gpt-4o-mini";
  let model: any;

  // If the model name is a Gemini model, use the native Google AI Studio SDK.
  // This avoids the unstable OpenAI compatibility layer and fixes 404/429 errors.
  if (modelName.toLowerCase().includes("gemini")) {
    console.log(`[Agent] Initializing native Google Gemini model: ${modelName}`);
    
    // The native SDK expects the model name without 'models/' prefix
    const cleanModelName = modelName.replace("models/", "");

    model = new ChatGoogleGenerativeAI({
      model: cleanModelName,
      temperature: 0.2,
      apiKey: apiKey || "dummy-key",
      maxRetries: 5,
    });
  } else {
    console.log(`[Agent] Initializing OpenAI model: ${modelName}`);
    model = new ChatOpenAI({
      modelName,
      temperature: 0.2,
      apiKey: apiKey || "dummy-key",
      maxRetries: 5,
      configuration: {
        baseURL: process.env.OPENAI_API_BASE_URL || undefined,
      }
    });
  }

  const tools = getTools();
  const prompt = getAgentPrompt();

  const agent = createToolCallingAgent({
    llm: model,
    tools,
    prompt,
  });

  // Enable returnIntermediateSteps so we can capture the reasoning and tool calls
  return new AgentExecutor({
    agent,
    tools,
    returnIntermediateSteps: true,
    verbose: true,
  });
};
