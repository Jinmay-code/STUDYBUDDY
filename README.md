# StudyBuddy: AI Study Helper for Engineering Students

StudyBuddy is a website where engineering students can chat with an AI tutor, ask doubts and get simple explanations of subjects like Python, C++ and Computer Networks.

https://studybuddy-app-topaz.vercel.app/

## Why I built this
Second-year engineering students often get stuck on tough topics when no teacher or friend is available. StudyBuddy gives instant, simple explanations with short examples, any time.

## Features
- Chatbot that answers with a real AI model (Google Gemini). No pre-written replies
- Friendly error messages for empty input and API failures
- Answers shown with proper formatting (headings, bullet points, tables)
- Home, Chatbot and About pages
- Mobile-friendly design

## Tech used
- Frontend: HTML, CSS, JavaScript
- Backend: one serverless function (`api/chat.js`) on Vercel
- AI: Google Gemini API
- Hosting: Vercel, code on GitHub

## How the chatbot works
1. The student types a question on the chat page.
2. `script.js` sends the question to my backend route `/api/chat`.
3. `api/chat.js` adds the tutor instructions and calls the Gemini API.
4. The API key is stored in a Vercel environment variable, so it never appears in the frontend code or on GitHub.
5. The answer is sent back and `script.js` shows it with formatting.

## AI tools used
| Tool | Job |
| --- | --- |
| ChatGPT | Generated the first version of the website from my five-part prompt |
| Google Gemini | Powers the chatbot through its API |
| Claude | Reviewed my code and added formatting for answers (bold, lists, tables) |

## Screenshots
**Before (answers showed raw symbols):**

![Before](chat-before.png)

**After (answers formatted properly):**

![After](chat-after.png)

## Bugs I fixed
- ChatGPT used a Gemini model name that doesn't exist, so I checked Google's model list and changed it.
- `npm run dev` caused a recursive error with Vercel, so I renamed the script to `local`.
- Gemini's free tier was unavailable on my college account, so I created a key with a personal account.
- Some Gemini models showed "high demand" errors, so I switched to `gemini-3.5-flash-lite`.
- Answers showed raw `**` and `###` symbols, so I added a markdown renderer to `script.js`.

## Prompt documentation
My original prompts, improved prompts and what changed are in the [Prompt Log] (https://docs.google.com/document/d/1t2-55pUQuQVp0vymouYdIGkflAHL4s7X9zX60LNioqI/edit?usp=sharing)
## Run it locally
1. Install Node.js and run `npm install`
2. Create a `.env` file with `GEMINI_API_KEY=your_key_here`
3. Run `npm run local`
4. Open the localhost link it prints

## Team
YOUR NAME, TEAMMATE 2, TEAMMATE 3
