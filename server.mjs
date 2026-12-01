import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { dirname, extname, isAbsolute, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 3000);
const apiUrl = "https://openrouter.ai/api/v1/chat/completions";
const model = process.env.OPENROUTER_MODEL || "openrouter/free";
const topicNames = {
  science: "Science",
  history: "History",
  geography: "Geography",
  technology: "Technology",
  nature: "Nature",
  arts: "Arts and culture"
};
const difficultyNames = {
  easy: "easy, suitable for a casual warm-up",
  medium: "medium, requiring some knowledge and thought",
  hard: "hard, requiring deeper subject knowledge"
};
const staticFiles = new Map([
  ["/", "index.html"],
  ["/index.html", "index.html"],
  ["/styles.css", "styles.css"],
  ["/app.js", "app.js"]
]);
const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8"
};

function sendJson(response, status, payload) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  response.end(JSON.stringify(payload));
}

async function readJsonBody(request) {
  const chunks = [];
  let length = 0;
  for await (const chunk of request) {
    length += chunk.length;
    if (length > 4096) {
      const error = new Error("Request body is too large.");
      error.status = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString("utf8"));
  } catch {
    const error = new Error("Request body must be valid JSON.");
    error.status = 400;
    throw error;
  }
}

function validateQuestions(questions) {
  if (!Array.isArray(questions) || questions.length !== 5) {
    throw new Error("The AI did not return exactly five questions.");
  }

  for (const [index, question] of questions.entries()) {
    if (
      !question ||
      typeof question.question !== "string" ||
      !question.question.trim() ||
      question.question.length > 500 ||
      !Array.isArray(question.choices) ||
      question.choices.length !== 4 ||
      question.choices.some((choice) => typeof choice !== "string" || !choice.trim() || choice.length > 200) ||
      new Set(question.choices.map((choice) => choice.trim().toLowerCase())).size !== 4 ||
      !Number.isInteger(question.answer) ||
      question.answer < 0 ||
      question.answer > 3 ||
      typeof question.hint !== "string" ||
      !question.hint.trim() ||
      question.hint.length > 300 ||
      typeof question.explanation !== "string" ||
      !question.explanation.trim() ||
      question.explanation.length > 600
    ) {
      throw new Error(`The AI returned an invalid question at position ${index + 1}.`);
    }
  }
  return questions;
}

export async function generateQuestions(topic, difficulty) {
  if (!topicNames[topic] || !difficultyNames[difficulty]) {
    const error = new Error("Choose a valid topic and difficulty.");
    error.status = 400;
    throw error;
  }
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey || /^(add_|your_|replace_)/i.test(apiKey)) {
    const error = new Error("OpenRouter is not configured. Add OPENROUTER_API_KEY to the local .env file, then restart the app.");
    error.status = 503;
    throw error;
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    let response;
    try {
      response = await fetch(apiUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "HTTP-Referer": `http://localhost:${port}`,
          "X-Title": "Quizly"
        },
        body: JSON.stringify({
          model,
          temperature: 1,
          max_tokens: 2200,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content: [
                "You are Nova, a creative and fact-conscious quiz host.",
                "Generate exactly five fresh, distinct multiple-choice questions for one quiz round.",
                "Vary the subtopics and question styles.",
                "Each question must have four distinct choices and exactly one correct answer.",
                "Keep every field brief: question up to 14 words, choices up to 5 words each, hint up to 8 words, explanation up to 12 words.",
                "Return only a JSON object with a questions array.",
                "Each question needs question (string), choices (four strings), answer (zero-based integer), hint (string), explanation (string).",
                ...(attempt === 1 ? ["The previous response was incomplete. Use even shorter wording and finish all five questions."] : [])
              ].join(" "),
            },
            {
              role: "user",
              content: `Create five new ${difficultyNames[difficulty]} ${topicNames[topic]} questions for this round.`
            }
          ]
        }),
        signal: AbortSignal.timeout(45000)
      });
    } catch (error) {
      const message = error.name === "TimeoutError"
        ? "OpenRouter took too long to respond. Please try again."
        : "Could not connect to OpenRouter. Check your connection and try again.";
      const wrapped = new Error(message, { cause: error });
      wrapped.status = 502;
      throw wrapped;
    }

    let result;
    try {
      result = await response.json();
    } catch {
      const error = new Error("OpenRouter returned an unreadable response. Please try again.");
      error.status = 502;
      throw error;
    }
    if (!response.ok) {
      const detail = result.error?.message;
      const error = new Error(detail || `OpenRouter request failed with status ${response.status}.`);
      error.status = response.status === 401 || response.status === 429 ? response.status : 502;
      throw error;
    }

    const content = result.choices?.[0]?.message?.content;
    if (typeof content !== "string") {
      const error = new Error("OpenRouter returned no quiz questions. Please try again.");
      error.status = 502;
      throw error;
    }
    try {
      return validateQuestions(JSON.parse(content).questions);
    } catch (error) {
      if (attempt === 0) {
        console.warn("OpenRouter returned incomplete quiz JSON; retrying once.", {
          model,
          finishReason: result.choices?.[0]?.finish_reason
        });
        continue;
      }
      const wrapped = new Error("OpenRouter returned incomplete questions twice. Please try again or choose another model.", { cause: error });
      wrapped.status = 502;
      throw wrapped;
    }
  }
  throw new Error("Question generation ended unexpectedly.");
}

export function createAppServer() {
  return createServer(async (request, response) => {
    const requestUrl = new URL(request.url, "http://localhost");
    if (requestUrl.pathname === "/api/questions") {
      if (request.method !== "POST") {
        sendJson(response, 405, { error: "Use POST to generate quiz questions." });
        return;
      }
      try {
        const body = await readJsonBody(request);
        const questions = await generateQuestions(body.topic, body.difficulty);
        sendJson(response, 200, { questions });
      } catch (error) {
        const status = Number.isInteger(error.status) ? error.status : 500;
        if (status >= 500) console.error("Quiz question generation failed:", error);
        sendJson(response, status, { error: error.message || "The server could not generate questions." });
      }
      return;
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      sendJson(response, 405, { error: "Method not allowed." });
      return;
    }
    const fileName = staticFiles.get(requestUrl.pathname);
    if (!fileName) {
      sendJson(response, 404, { error: "Not found." });
      return;
    }
    const filePath = resolve(root, fileName);
    const pathFromRoot = relative(root, filePath);
    if (isAbsolute(pathFromRoot) || pathFromRoot.startsWith("..")) {
      sendJson(response, 403, { error: "Forbidden." });
      return;
    }
    try {
      const contents = await readFile(filePath);
      response.writeHead(200, {
        "Content-Type": mimeTypes[extname(filePath)],
        "X-Content-Type-Options": "nosniff"
      });
      response.end(request.method === "HEAD" ? undefined : contents);
    } catch (error) {
      console.error("Static file read failed:", error);
      sendJson(response, 500, { error: "Could not load the app." });
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createAppServer();
  server.listen(port, "127.0.0.1", () => {
    console.log(`Quizly is running at http://localhost:${port}`);
  });
}
