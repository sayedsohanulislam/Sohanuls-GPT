import { tool } from "@langchain/core/tools";
import { z } from "zod";

// A custom calculator tool that performs basic arithmetic
export const calculatorTool = tool(
  async ({ expression }) => {
    try {
      // Clean the expression to allow only numbers, operators, parentheses, and spaces
      const cleanExpression = expression.replace(/[^0-9+\-*/().\s]/g, "");
      
      // Basic validation
      if (!cleanExpression || cleanExpression.trim() === "") {
        throw new Error("Invalid characters or empty expression");
      }

      // Evaluate the sanitized expression safely
      const result = new Function(`return ${cleanExpression}`)();
      
      if (typeof result !== "number" || isNaN(result) || !isFinite(result)) {
        throw new Error("Result is not a valid finite number");
      }
      
      return `Result of calculating "${expression}" is: ${result}`;
    } catch (error: any) {
      return `Error calculating "${expression}": ${error.message}`;
    }
  },
  {
    name: "calculator",
    description: "Use this tool to solve simple mathematical and arithmetic expressions. Input should be a mathematical string, e.g. '1523 * 45' or '(12 + 8) / 2'.",
    schema: z.object({
      expression: z.string().describe("The arithmetic expression to evaluate"),
    }),
  }
);

// A custom Tavily web search tool that connects to the Tavily API directly
export const tavilySearchTool = tool(
  async ({ query }) => {
    const apiKey = process.env.TAVILY_API_KEY;
    if (!apiKey) {
      return "Error: TAVILY_API_KEY is not configured in the server environment.";
    }

    try {
      const response = await fetch("https://api.tavily.com/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          api_key: apiKey,
          query: query,
          search_depth: "basic",
          max_results: 3,
        }),
      });

      if (!response.ok) {
        throw new Error(`Tavily API responded with status ${response.status}`);
      }

      const data: any = await response.json();
      
      if (!data.results || data.results.length === 0) {
        return `No search results found for query: "${query}"`;
      }

      const resultsText = data.results
        .map((res: any) => `Title: ${res.title}\nURL: ${res.url}\nSnippet: ${res.content}\n---`)
        .join("\n");

      return `Search results for "${query}":\n\n${resultsText}`;
    } catch (error: any) {
      return `Error performing web search: ${error.message}`;
    }
  },
  {
    name: "tavily_search_results_json",
    description: "Search the web for real-time information, news, current events, and facts. Input should be a search query string.",
    schema: z.object({
      query: z.string().describe("The search query to look up on the web"),
    }),
  }
);

// We will return the list of active tools depending on the environment
export const getTools = () => {
  const tools: any[] = [calculatorTool];

  if (process.env.TAVILY_API_KEY) {
    tools.push(tavilySearchTool);
    console.log("Tavily Search Tool successfully registered.");
  } else {
    console.log("Tavily Search Tool not registered because TAVILY_API_KEY is missing in .env.");
  }

  return tools;
};
