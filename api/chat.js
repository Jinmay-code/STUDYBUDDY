
export default async function handler(request, response) {
  // Allow only POST requests
  if (request.method !== "POST") {
    return response.status(405).json({
      error: "Please send a chat message using POST."
    });
  }

  // Read the API key from the server environment
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return response.status(500).json({
      error: "The AI tutor is not configured yet. Please try again later."
    });
  }

  // Validate the student's question
  const { message } = request.body || {};

  if (typeof message !== "string" || !message.trim()) {
    return response.status(400).json({
      error: "Please type a question before sending."
    });
  }

  if (message.length > 4000) {
    return response.status(400).json({
      error: "Your question is too long. Please keep it under 4000 characters."
    });
  }

  const systemInstruction = `
You are StudyBuddy, a friendly AI tutor for second-year
engineering students in India.

Your job is to help students understand technical subjects
such as Python, C++, Data Structures, and Computer Networks.

Follow these rules:
1. Explain concepts in simple, student-friendly English.
2. Break difficult topics into small steps.
3. Use short, practical examples whenever helpful.
4. Explain code line by line when asked.
5. Keep answers clear and focused.
6. Use headings and bullet points when useful.
7. Be encouraging, patient, and respectful.
8. If a question is unclear, ask a short clarification.
9. Never pretend to know something you are unsure about.
10. Do not unnecessarily make answers very long.
`;

  try {
    const geminiResponse = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [
              {
                text: systemInstruction
              }
            ]
          },
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: message.trim()
                }
              ]
            }
          ],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 1200
          }
        })
      }
    );

    const data = await geminiResponse.json();

    if (!geminiResponse.ok) {
      console.error("Gemini API error:", data.error?.message);

      return response.status(502).json({
        error: "The AI tutor is having trouble right now. Please try again."
      });
    }

    const answer =
      data.candidates?.[0]?.content?.parts
        ?.map((part) => part.text || "")
        .join("")
        .trim();

    if (!answer) {
      return response.status(502).json({
        error: "The AI couldn't generate an answer. Please try another question."
      });
    }

    return response.status(200).json({
      answer
    });
  } catch (error) {
    console.error("StudyBuddy server error:", error.message);

    return response.status(500).json({
      error: "Something went wrong. Please check your connection and try again."
    });
  }
}
