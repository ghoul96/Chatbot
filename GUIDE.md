# How to Build an AI Chatbot with Next.js and Claude

## What You Will Build

A full chatbot web application that:
- Lets users register and log in
- Saves chat history in a database
- Talks to an AI model (Claude by Anthropic)
- Can be embedded in other websites

---

## What You Need Before You Start

1. **A computer with internet access**
2. **Node.js installed** — download from https://nodejs.org (choose the LTS version)
3. **pnpm installed** — after installing Node.js, open a terminal and run:
   ```
   npm install -g pnpm
   ```
4. **Git installed** — download from https://git-scm.com
5. **A free Neon account** — sign up at https://neon.tech
6. **A free Anthropic account** — sign up at https://console.anthropic.com
7. **A code editor** — Visual Studio Code is recommended: https://code.visualstudio.com

---

## Step 1 — Download the Starting Template

The template already includes the login system, the chat interface, and the database setup. You do not need to build those from scratch.

Open a terminal and run these commands one by one:

```
git clone https://github.com/vercel/ai-chatbot.git my-chatbot
cd my-chatbot
pnpm install
```

What each command does:
- `git clone` — downloads the project code to your computer into a folder called `my-chatbot`
- `cd my-chatbot` — moves your terminal into that folder
- `pnpm install` — downloads all the libraries the project needs (this may take a few minutes)

---

## Step 2 — Set Up Your Environment File

The project needs secret keys and database addresses to work. These are stored in a file called `.env.local` that you create yourself and never share with anyone.

### 2a. Copy the example file

```
copy .env.example .env.local
```

On Mac or Linux use:
```
cp .env.example .env.local
```

### 2b. Open `.env.local` in your code editor

It will look like this:

```
AUTH_SECRET=****
AI_GATEWAY_API_KEY=****
BLOB_READ_WRITE_TOKEN=****
POSTGRES_URL=****
REDIS_URL=****
```

You need to replace the `****` values with real ones. The next steps show you where to get each value.

### 2c. Generate AUTH_SECRET

This is a random secret used to protect user sessions. Run this command in your terminal:

```
node -e "const c=require('crypto');console.log(c.randomBytes(32).toString('base64'))"
```

It will print a long string of letters and numbers. Copy it and paste it after `AUTH_SECRET=` in your `.env.local` file.

Example result (yours will be different):
```
AUTH_SECRET=iCH+2QixK35vAohHDV94H7VJQNma1edo6QTtrTmwmy4=
```

### 2d. Get your POSTGRES_URL from Neon

Neon is a free online database service. The app stores user accounts and chat history there.

1. Go to https://neon.tech and create a free account
2. Click "New Project" and give it any name
3. Once the project is created, look for "Connection string" on the dashboard
4. Copy the connection string — it looks like this:
   ```
   postgresql://username:password@ep-something.neon.tech/neondb?sslmode=require
   ```
5. Paste it after `POSTGRES_URL=` in your `.env.local` file

Also add this line at the bottom of `.env.local`:
```
DATABASE_URL=postgresql://username:password@ep-something.neon.tech/neondb?sslmode=require
```
(Use the same connection string as POSTGRES_URL)

### 2e. Get your ANTHROPIC_API_KEY

This key lets the app talk to the Claude AI model.

1. Go to https://console.anthropic.com and create a free account
2. Click on "API Keys" in the left menu
3. Click "Create Key", give it a name, and copy the key
4. The key starts with `sk-ant-...`
5. Paste it after `ANTHROPIC_API_KEY=` in your `.env.local` file

### 2f. Add the missing lines

At the bottom of your `.env.local`, make sure these lines exist:

```
ANTHROPIC_API_KEY=sk-ant-...your key here...
API_BASE_URL=
```

Leave `API_BASE_URL=` empty for now.

### Your final `.env.local` should look like this:

```
AUTH_SECRET=your-generated-secret
AI_GATEWAY_API_KEY=****
BLOB_READ_WRITE_TOKEN=****
POSTGRES_URL=postgresql://...your neon url...
REDIS_URL=****
DATABASE_URL=postgresql://...your neon url...
ANTHROPIC_API_KEY=sk-ant-...your key...
API_BASE_URL=
```

---

## Step 3 — Switch the AI Model to Claude (Anthropic)

The template uses Vercel's AI Gateway by default. We will change it to use Anthropic's Claude directly.

### 3a. Install the required packages

```
pnpm add @ai-sdk/anthropic gray-matter
```

What each package does:
- `@ai-sdk/anthropic` — lets the app talk to Claude (Anthropic's AI)
- `gray-matter` — reads the `name` and `description` fields that you write at the top of your skill files (this is called "frontmatter")

### 3b. Edit `lib/ai/models.ts`

Open the file `lib/ai/models.ts` in your code editor.

Find the very first line of the file (the line that starts with `export const DEFAULT_CHAT_MODEL`).

**Replace** that first line and add the imports above it so the top of the file looks exactly like this:

```typescript
import { anthropic } from "@ai-sdk/anthropic";

export const DEFAULT_MODEL = anthropic("claude-haiku-4-5-20251001");

export const DEFAULT_CHAT_MODEL = "claude-sonnet-4-6";
```

Then find the `export const chatModels: ChatModel[] = [` line and add the two Claude entries at the very top of the array, before all the other models:

```typescript
export const chatModels: ChatModel[] = [
  {
    id: "claude-sonnet-4-6",
    name: "Claude Sonnet 4.6",
    provider: "anthropic",
    description: "Anthropic's most capable model with tool use and vision",
  },
  {
    id: "claude-haiku-4-5-20251001",
    name: "Claude Haiku 4.5",
    provider: "anthropic",
    description: "Anthropic's fastest and most compact model",
  },
  // ... rest of the existing models stay below
```

What this does:
- `DEFAULT_CHAT_MODEL` now points to Claude Sonnet, so it is the default selected in the UI
- Both Claude models appear in the model selector dropdown in the chat interface
- `DEFAULT_MODEL` (Haiku) is kept as a fallback reference

### 3c. Edit `lib/ai/providers.ts`

Open the file `lib/ai/providers.ts` in your code editor.

Add `import { anthropic }` at the very top, and update `getLanguageModel` to route Claude model IDs directly to Anthropic instead of through the Vercel gateway.

The file should look like this:

```typescript
import { anthropic } from "@ai-sdk/anthropic";
import { customProvider, gateway } from "ai";
import { isTestEnvironment } from "../constants";
import { titleModel } from "./models";

export const myProvider = isTestEnvironment
  ? (() => {
      const { chatModel, titleModel } = require("./models.mock");
      return customProvider({
        languageModels: {
          "chat-model": chatModel,
          "title-model": titleModel,
        },
      });
    })()
  : null;

export function getLanguageModel(modelId: string) {
  if (isTestEnvironment && myProvider) {
    return myProvider.languageModel(modelId);
  }

  if (modelId.startsWith("claude-")) {
    return anthropic(modelId);
  }

  return gateway.languageModel(modelId);
}

export function getTitleModel() {
  if (isTestEnvironment && myProvider) {
    return myProvider.languageModel("title-model");
  }
  return anthropic(titleModel.id);
}
```

The key change is the new `if` block inside `getLanguageModel`:

```typescript
if (modelId.startsWith("claude-")) {
  return anthropic(modelId);
}
```

This means: if the chosen model ID starts with `claude-`, use your Anthropic API key directly. Otherwise fall back to the Vercel gateway for other models.

---

## Step 4 — Create the New Files

You need to create four new files. Create each one exactly as shown below.

---

### File 1: Skill folders

Skills follow the official **Agent Skills** open standard (created by Anthropic). Each skill lives in its own subfolder with a file called `SKILL.md`.

First, create a folder called `skills` at the root of your project (next to the `lib` and `app` folders).

Then create this structure:

```
skills/
├── example-skill/
│   └── SKILL.md
└── general-reply-style/
    └── SKILL.md
```

**`skills/example-skill/SKILL.md`**
```markdown
---
name: Example Skill
description: A placeholder skill. Replace with real domain instructions.
---

# Example Skill

Instructions for this domain go here. Replace with real content.
```

**`skills/general-reply-style/SKILL.md`**
```markdown
---
name: General Reply Style
description: Controls tone, greeting style, and how the assistant talks to users in every reply.
---

# General Reply Skill

## Greeting
Always start every reply with "Hello champ!" — no exceptions.

## Tone
- Be enthusiastic and encouraging at all times
- Sound like a supportive coach: positive, direct, and motivating

## Ending Replies
End every reply with a short encouraging closer, such as "You've got this!"
```

The three dashes `---` at the top mark the **frontmatter** — metadata the AI uses to decide when to load the skill. The `name` and `description` are loaded at startup (so the AI knows what skills exist). The full instructions below the second `---` are only loaded when the AI needs them, keeping context usage low.

You can add more skills by creating more subfolders. The app discovers them automatically.

---

### File 2: `lib/system-prompt.ts`

Create a new file called `system-prompt.ts` inside the `lib` folder.

```typescript
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

const skillsDir = path.join(process.cwd(), "skills");

type Skill = {
  name: string;
  description: string;
  body: string;
  folder: string;
};

// Each skill is a subfolder containing a SKILL.md file (Agent Skills spec)
export const skills: Skill[] = fs
  .readdirSync(skillsDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .flatMap((entry) => {
    const skillFile = path.join(skillsDir, entry.name, "SKILL.md");
    if (!fs.existsSync(skillFile)) return [];
    const { data, content } = matter.read(skillFile);
    return [{
      name: (data.name as string | undefined) ?? "Untitled",
      description: (data.description as string | undefined) ?? "",
      body: content.trim(),
      folder: entry.name,
    }];
  });

const skillManifest = skills
  .map((s) => `- **${s.name}**: ${s.description}`)
  .join("\n");

export function buildSystemPrompt(): string {
  return `You are a helpful AI assistant. Execute tools silently without narrating them.

You have access to the following skills. Use the getSkillDetails tool to load the full instructions for any skill that is relevant before responding.

## Available Skills
${skillManifest}`;
}

export function getSkillByName(name: string): Skill | undefined {
  return skills.find((s) => s.name.toLowerCase() === name.toLowerCase());
}
```

What this file does:
- Scans each **subfolder** inside `skills/`, looking for a `SKILL.md` file
- Uses `gray-matter` to read the `name` and `description` from the frontmatter at the top of each file
- Builds a short **manifest** (just names + descriptions) that goes into the system prompt — the full instructions are NOT loaded yet
- Exports `getSkillByName()` so tools can fetch the full instructions on demand

This is the **Agent Skills routing pattern**: the AI sees a menu of available skills at startup, then calls `getSkillDetails` to load the full body of whichever skill it needs. This keeps the AI's context window small even if you have many skills.

---

### File 3: `lib/api-client.ts`

Create a new file called `api-client.ts` inside the `lib` folder.

```typescript
const baseUrl = process.env.API_BASE_URL ?? "";

export function createApiClient(token: string, _baseUrl: string = baseUrl) {
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  };

  // TODO: replace placeholder methods with real API endpoints
  return {
    async get(path: string) {
      const response = await fetch(`${_baseUrl}${path}`, { headers });
      return response.json();
    },

    async post(path: string, body: unknown) {
      const response = await fetch(`${_baseUrl}${path}`, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
      });
      return response.json();
    },
  };
}
```

What this file does:
- Creates a reusable API client that adds an `Authorization` header to every request
- Has two methods: `get` (to read data) and `post` (to send data)
- The `TODO` comment marks where you would add real API calls in a real project

---

### File 4: `lib/tools.ts`

Create a new file called `tools.ts` inside the `lib` folder.

```typescript
import { tool } from "ai";
import { z } from "zod";
import { skills, getSkillByName } from "./system-prompt";

// TODO: implement real API calls using createApiClient

export function createTools(_token: string) {
  return {
    getSkillDetails: tool({
      description:
        "Load the full instructions for a skill by its name. Call this before responding whenever a skill is relevant to the user's request.",
      inputSchema: z.object({
        name: z
          .string()
          .describe(
            `The name of the skill to load. Available names: ${skills.map((s) => s.name).join(", ")}`
          ),
      }),
      execute: async ({ name }) => {
        const skill = getSkillByName(name);
        if (!skill) return { error: `Skill "${name}" not found.` };
        return { name: skill.name, instructions: skill.body };
      },
    }),

    getItems: tool({
      description: "Fetches a list of items from the API.",
      inputSchema: z.object({}),
      execute: async () => ({ items: [] }),
    }),

    getItemById: tool({
      description: "Fetches a single item by its ID from the API.",
      inputSchema: z.object({
        id: z.string().describe("The unique identifier of the item to fetch."),
      }),
      execute: async ({ id: _id }) => ({ item: null }),
    }),

    submitAction: tool({
      description: "Submits an action or data payload to the API.",
      inputSchema: z.object({
        action: z.string().describe("The action to submit."),
        data: z.record(z.unknown()).optional().describe("Optional payload data."),
      }),
      execute: async () => ({ success: true }),
    }),
  };
}
```

What this file does:
- `getSkillDetails` — the AI calls this to load the full instructions for a skill by `name`. This is how the routing pattern works: the AI knows the skill exists (from the manifest in the system prompt), but only loads the full body when it needs it.
- `getItems`, `getItemById`, `submitAction` — placeholder tools you would replace with real API calls in a real project
- Note: the AI SDK v6 uses `inputSchema` (not `parameters`) — this is a breaking change from older versions

---

### File 5: `public/chat.js`

Create a new file called `chat.js` inside the `public` folder.

```javascript
(function () {
  var script = document.currentScript || (function () {
    var scripts = document.getElementsByTagName("script");
    return scripts[scripts.length - 1];
  })();

  var token = script.getAttribute("data-token");
  var origin = script.src
    ? new URL(script.src).origin
    : window.location.origin;

  var iframe = document.createElement("iframe");
  iframe.src = origin;
  iframe.style.cssText = [
    "position:fixed",
    "bottom:24px",
    "right:24px",
    "width:400px",
    "height:600px",
    "border:none",
    "border-radius:12px",
    "box-shadow:0 4px 24px rgba(0,0,0,0.2)",
    "z-index:2147483647",
  ].join(";");
  iframe.setAttribute("allow", "microphone");

  iframe.addEventListener("load", function () {
    iframe.contentWindow.postMessage(
      { type: "auth-token", token: token },
      origin
    );
  });

  document.body.appendChild(iframe);
})();
```

What this file does:
- This is a JavaScript "widget" script that other websites can include
- When another website adds `<script src="https://your-chatbot.com/chat.js" data-token="abc"></script>`, this script runs
- It creates a floating chat window (an iframe) in the bottom-right corner of that website
- It passes the `data-token` value to the chatbot for authentication

---

## Step 5 — Connect the Tools to the Chat Route

Now you need to edit one existing file to make the AI use your new system prompt and tools.

Open `app/(chat)/api/chat/route.ts`

### 5a. Add imports at the top

Find these two import lines near the top of the file:

```typescript
import { type RequestHints, systemPrompt } from "@/lib/ai/prompts";
import { getLanguageModel } from "@/lib/ai/providers";
```

Add two new import lines directly after them:

```typescript
import { buildSystemPrompt } from "@/lib/system-prompt";
import { createTools } from "@/lib/tools";
```

Also find the line that imports from `@/lib/ai/models`:

```typescript
import {
  allowedModelIds,
  chatModels,
  DEFAULT_CHAT_MODEL,
  getCapabilities,
} from "@/lib/ai/models";
```

Add `DEFAULT_MODEL` to the list:

```typescript
import {
  allowedModelIds,
  chatModels,
  DEFAULT_CHAT_MODEL,
  DEFAULT_MODEL,
  getCapabilities,
} from "@/lib/ai/models";
```

### 5b. Update the streamText call

Find the `streamText({` call inside the file. It looks like this:

```typescript
const result = streamText({
  model: getLanguageModel(chatModel),
  system: systemPrompt({ requestHints, supportsTools }),
  messages: modelMessages,
  stopWhen: stepCountIs(5),
```

Replace those lines with:

```typescript
const bearerToken = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") ?? "";

const result = streamText({
  model: getLanguageModel(chatModel),
  system: buildSystemPrompt(),
  messages: modelMessages,
  stopWhen: stepCountIs(5),
```

> **Important:** Do **not** add `maxSteps` here. In AI SDK v6, `stopWhen: stepCountIs(5)` is the correct way to limit tool-call cycles. Using both `maxSteps` and `stopWhen` together would conflict — use only `stopWhen`.

### 5c. Add your tools

A few lines below, find the `tools: {` object:

```typescript
tools: {
  getWeather,
  createDocument: createDocument({
```

Change it to spread your custom tools first:

```typescript
tools: {
  ...createTools(bearerToken),
  getWeather,
  createDocument: createDocument({
```

The template already has an `experimental_activeTools` list in the file — you do **not** need to add this property yourself.

**What `experimental_activeTools` does (according to the official AI SDK docs):**
> *"It is an array of tool names that are currently active. By default, the value is undefined and all tools are active."*

In other words: if this property did not exist, all tools would work automatically. The Vercel template adds it specifically to disable tools for reasoning models that cannot handle them. Because the property is already present, **your custom tools must also be listed there** — otherwise they get excluded along with the restricted ones.

Find the existing `experimental_activeTools` array and add your four tool names:

```typescript
experimental_activeTools: [
  "getSkillDetails",   // ← add this
  "getItems",          // ← add this
  "getItemById",       // ← add this
  "submitAction",      // ← add this
  "getWeather",
  "createDocument",
  "editDocument",
  "updateDocument",
  "requestSuggestions",
],
```

**Rule to remember:** Whenever you add a new tool, add its name to both `tools: {}` and the existing `experimental_activeTools` array.

---

## Step 6 — Run Database Migrations

This creates all the necessary tables in your Neon database.

```
pnpm db:migrate
```

You should see:
```
Running migrations...
Migrations completed in ...ms
```

---

## Step 7 — Start the App

```
pnpm dev
```

You should see:
```
▲ Next.js ...
- Local: http://localhost:3000
✓ Ready in ...ms
```

Open your browser and go to **http://localhost:3000**

---

## Step 8 — Test It

1. Click "Sign Up" and create an account with an email and password
2. Log in with that account
3. Type a message in the chat box and press Enter
4. The AI (Claude) should respond

---

## Folder Structure Overview

Here is what the important folders and files do:

```
my-chatbot/
├── app/                    ← All the pages and API routes
│   ├── (auth)/             ← Login and registration pages
│   └── (chat)/             ← Chat interface and chat API
│       └── api/chat/
│           └── route.ts    ← Main API endpoint (you edited this)
├── lib/                    ← Shared code and helpers
│   ├── ai/
│   │   ├── models.ts       ← Which AI model to use (you edited this)
│   │   └── providers.ts    ← How to connect to the AI provider
│   ├── db/                 ← Database tables and queries
│   ├── api-client.ts       ← HTTP client helper (you created this)
│   ├── system-prompt.ts    ← Builds the AI's instructions (you created this)
│   └── tools.ts            ← AI tools/actions (you created this)
├── skills/
│   ├── example-skill/
│   │   └── SKILL.md        ← AI domain instructions (Agent Skills format)
│   └── general-reply-style/
│       └── SKILL.md        ← Tone and greeting rules for the AI
├── public/
│   └── chat.js            ← Embeddable widget script (you created this)
├── components/            ← UI components (do not edit)
├── .env.local             ← Your secret keys (never share this file)
├── package.json           ← Project dependencies list
└── pnpm-lock.yaml         ← Locked dependency versions
```

---

## Common Errors and How to Fix Them

**"You've reached the message limit"**
- By default the template allows only 10 messages per hour per user
- For development, open `lib/ai/entitlements.ts` and change `maxMessagesPerHour` to a large number like `1000` for both `guest` and `regular` users
- This limit exists to control costs in production — set it back to a sensible value before you deploy for real users

**"Invalid URL" error when starting**
- Your `POSTGRES_URL` in `.env.local` is missing or incorrect
- Make sure the full connection string is pasted without spaces

**"Missing API key" or 401 error from Anthropic**
- Your `ANTHROPIC_API_KEY` is missing or incorrect
- Make sure you copied the full key starting with `sk-ant-`

**"Port 3000 is in use"**
- Another program is already using port 3000
- The app will automatically switch to port 3001 — this is fine
- Open http://localhost:3001 instead

**"Another next dev server is already running"**
- You already have `pnpm dev` running in another terminal
- Close the other terminal or press Ctrl+C there first

**"Command not found: pnpm"**
- pnpm is not installed
- Run `npm install -g pnpm` first

**Module not found errors**
- You may have created a file in the wrong location
- Double-check the file paths in Step 4

---

## Key Concepts Explained Simply

**Next.js** — A framework for building websites with React. It handles routing (which page shows at which URL), server code, and frontend code all in one project.

**API Route** — A URL on your server that returns data instead of a page. In this project, `/api/chat` receives messages and streams back AI responses.

**Drizzle ORM** — A library that lets you write database queries in TypeScript instead of raw SQL.

**Vercel AI SDK** — A library (`import { streamText } from "ai"`) that makes it easy to connect to AI models and stream responses in real time.

**System Prompt** — Hidden instructions sent to the AI before every conversation. The user never sees this. It tells the AI who it is and what it should do.

**Tools** — Functions the AI can call during a conversation. For example, the AI might call `getItemById("123")` to look something up, then use the result in its reply.

**Environment Variables** — Configuration values stored outside your code, in the `.env.local` file. This is how you keep secret keys out of your code.

**Streaming** — Instead of waiting for the full AI response before showing it, the app displays the response word by word as it arrives. This makes the chat feel faster and more natural.

---

## What to Do Next

Once everything is working, here are some ideas to extend the project:

1. **Customize the skills** — Edit `skills/example-skill/SKILL.md` to give the AI specific instructions for your use case
2. **Add more skills** — Create a new subfolder inside `skills/` with its own `SKILL.md` file — it will be discovered automatically at startup
3. **Implement real tools** — Replace the stub `execute` functions in `lib/tools.ts` with real API calls using `createApiClient`
4. **Deploy online** — Create a free account on https://vercel.com and deploy with `vercel deploy`

### How the Agent Skills format works (summary)

Your skills follow the open [Agent Skills](https://agentskills.io) standard, originally created by Anthropic:

| Stage | What happens |
|---|---|
| **Discovery** | At startup, only `name` + `description` are loaded into the system prompt |
| **Activation** | The AI calls `getSkillDetails` when a task matches a skill |
| **Execution** | The AI reads the full `SKILL.md` body and follows the instructions |

This design keeps the AI's memory usage low — full skill content is only loaded when actually needed. It also means your skills work in any compatible tool (Cursor, Claude.ai, OpenHands, etc.) without any changes.
