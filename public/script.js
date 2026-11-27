document.addEventListener("DOMContentLoaded", () => {
  // Update the copyright year on all pages
  document.querySelectorAll("[data-year]").forEach((element) => {
    element.textContent = new Date().getFullYear();
  });

  // The chat elements exist only on chat.html
  const chatForm = document.getElementById("chat-form");

  if (!chatForm) {
    return;
  }

  const chatInput = document.getElementById("chat-input");
  const sendButton = document.getElementById("send-button");
  const messagesContainer = document.getElementById("chat-messages");
  const newChatButton = document.getElementById("new-chat");
  const clearChatButton = document.getElementById("clear-chat");

  let isWaiting = false;
  let typingElement = null;

  // Automatically resize the textarea as the student types
  function resizeInput() {
    chatInput.style.height = "auto";
    chatInput.style.height =
      Math.min(chatInput.scrollHeight, 150) + "px";
  }

  chatInput.addEventListener("input", resizeInput);

  // ---------- Markdown formatting ----------

  // Styles for formatted answers
  function addMarkdownStyles() {
    const style = document.createElement("style");
    style.textContent = `
      .markdown-body { white-space: normal; overflow-wrap: anywhere; }
      .markdown-body > :first-child { margin-top: 0; }
      .markdown-body > :last-child { margin-bottom: 0; }
      .markdown-body p { margin: 0 0 0.75em; }
      .markdown-body h3, .markdown-body h4,
      .markdown-body h5, .markdown-body h6 {
        margin: 1em 0 0.5em; line-height: 1.3; color: inherit;
      }
      .markdown-body h3 { font-size: 1.25em; }
      .markdown-body h4 { font-size: 1.12em; }
      .markdown-body h5, .markdown-body h6 { font-size: 1em; }
      .markdown-body ul, .markdown-body ol {
        margin: 0.5em 0 0.75em; padding-left: 1.5em;
      }
      .markdown-body ul { list-style: disc; }
      .markdown-body ol { list-style: decimal; }
      .markdown-body li { margin: 0.25em 0; }
      .markdown-body .table-wrapper { overflow-x: auto; margin: 0.75em 0; }
      .markdown-body table { border-collapse: collapse; min-width: 100%; }
      .markdown-body th, .markdown-body td {
        border: 1px solid rgba(128, 128, 128, 0.45);
        padding: 6px 10px; overflow-wrap: normal;
      }
      .markdown-body th { background: rgba(128, 128, 128, 0.15); }
      .markdown-body code {
        font-family: monospace; background: rgba(128, 128, 128, 0.18);
        padding: 1px 4px; border-radius: 4px;
      }
      .markdown-body pre {
        overflow-x: auto; padding: 12px; border-radius: 8px;
        background: rgba(128, 128, 128, 0.15);
      }
      .markdown-body pre code {
        background: none; padding: 0;
        white-space: pre; overflow-wrap: normal;
      }
      .markdown-body blockquote {
        margin: 0.75em 0; padding-left: 12px;
        border-left: 3px solid rgba(128, 128, 128, 0.5);
      }
    `;
    document.head.appendChild(style);
  }

  addMarkdownStyles();

  // Formats text inside one line: code, bold, italic and links
  function addInline(parent, text) {
    const pattern =
      /\\([\\`*_#|])|`([^`]+)`|\*\*\*(?=\S)(.+?)(?<=\S)\*\*\*|(?<![A-Za-z0-9])\*\*(?=\S)(.+?)(?<=\S)\*\*(?![A-Za-z0-9])|(?<![A-Za-z0-9*])\*(?![\s*])(.+?)(?<![\s*])\*(?![A-Za-z0-9*])|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;

    let lastIndex = 0;

    for (const match of text.matchAll(pattern)) {
      const [whole, escaped, code, boldItalic, bold, italic, linkText, url] =
        match;

      parent.append(text.slice(lastIndex, match.index));

      if (escaped !== undefined) {
        parent.append(escaped);
      } else if (code !== undefined) {
        const element = document.createElement("code");
        element.textContent = code;
        parent.appendChild(element);
      } else if (boldItalic !== undefined) {
        const strong = document.createElement("strong");
        const em = document.createElement("em");
        addInline(em, boldItalic);
        strong.appendChild(em);
        parent.appendChild(strong);
      } else if (bold !== undefined) {
        const element = document.createElement("strong");
        addInline(element, bold);
        parent.appendChild(element);
      } else if (italic !== undefined) {
        const element = document.createElement("em");
        addInline(element, italic);
        parent.appendChild(element);
      } else {
        const link = document.createElement("a");
        link.href = url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        addInline(link, linkText);
        parent.appendChild(link);
      }

      lastIndex = match.index + whole.length;
    }

    parent.append(text.slice(lastIndex));
  }

  // Patterns that identify each kind of line
  const fenceLine = /^\s*(`{3,}|~{3,})/;
  const headingLine = /^\s{0,3}(#{1,6})\s+(.*)$/;
  const ruleLine = /^\s*([-*_])(\s*\1){2,}\s*$/;
  const listLine = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
  const quoteLine = /^\s*>\s?/;
  const tableDivider =
    /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/;

  // A table is a row with | followed by a row like |---|---|
  function isTableStart(lines, i) {
    return (
      lines[i].includes("|") &&
      i + 1 < lines.length &&
      lines[i + 1].includes("|") &&
      tableDivider.test(lines[i + 1])
    );
  }

  function isBlockStart(lines, i) {
    const line = lines[i];

    return (
      fenceLine.test(line) ||
      headingLine.test(line) ||
      ruleLine.test(line) ||
      listLine.test(line) ||
      quoteLine.test(line) ||
      isTableStart(lines, i)
    );
  }

  // Splits a table row into cells
  function splitRow(line) {
    const trimmed = line.trim().replace(/^\|/, "").replace(/\|$/, "");
    const cells = trimmed.match(/(?:\\.|`[^`]*`|[^|])+|(?<=\|)(?=\|)|^(?=\|)|(?<=\|)$/g);

    return (cells || [""]).map((cell) => cell.trim());
  }

  // Converts the whole answer into headings, lists, tables, etc.
  function renderMarkdown(text, container) {
    const lines = String(text).replace(/\r\n?/g, "\n").split("\n");
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      let match;

      if (!line.trim()) {
        i++;
      } else if ((match = line.match(fenceLine))) {
        // Code block
        const fence = match[1];
        const indent = line.length - line.trimStart().length;
        const codeLines = [];
        i++;

        while (i < lines.length && !lines[i].trim().startsWith(fence)) {
          // Remove only the indentation that the opening ``` had
          codeLines.push(
            lines[i].replace(new RegExp(`^\\s{0,${indent}}`), "")
          );
          i++;
        }

        i++; // skip the closing ```

        const pre = document.createElement("pre");
        const code = document.createElement("code");
        code.textContent = codeLines.join("\n");
        pre.appendChild(code);
        container.appendChild(pre);
      } else if ((match = line.match(headingLine))) {
        // Heading: # becomes h3, ## becomes h4, and so on
        const level = Math.min(match[1].length + 2, 6);
        const heading = document.createElement("h" + level);
        addInline(heading, match[2].replace(/\s+#+\s*$/, ""));
        container.appendChild(heading);
        i++;
      } else if (ruleLine.test(line)) {
        // Horizontal line (---)
        container.appendChild(document.createElement("hr"));
        i++;
      } else if (isTableStart(lines, i)) {
        // Table
        const wrapper = document.createElement("div");
        wrapper.className = "table-wrapper";

        const table = document.createElement("table");
        const thead = document.createElement("thead");
        const tbody = document.createElement("tbody");

        const headers = splitRow(line);
        const alignments = splitRow(lines[i + 1]).map((cell) => {
          if (cell.startsWith(":") && cell.endsWith(":")) return "center";
          if (cell.endsWith(":")) return "right";
          return "left";
        });

        const makeRow = (cells, tag) => {
          const row = document.createElement("tr");

          headers.forEach((_, column) => {
            const cell = document.createElement(tag);
            cell.style.textAlign = alignments[column] || "left";
            addInline(cell, cells[column] || "");
            row.appendChild(cell);
          });

          return row;
        };

        thead.appendChild(makeRow(headers, "th"));
        i += 2;

        while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
          tbody.appendChild(makeRow(splitRow(lines[i]), "td"));
          i++;
        }

        table.appendChild(thead);
        table.appendChild(tbody);
        wrapper.appendChild(table);
        container.appendChild(wrapper);
      } else if (listLine.test(line)) {
        // Bullet and numbered lists, including lists inside lists
        const stack = [];

        while (i < lines.length) {
          const current = lines[i];
          const item = current.match(listLine);

          if (item && !ruleLine.test(current)) {
            const indent = item[1].length;
            const type = /\d/.test(item[2]) ? "ol" : "ul";

            while (stack.length && indent < stack[stack.length - 1].indent) {
              stack.pop();
            }

            let top = stack[stack.length - 1];

            if (top && indent === top.indent && type !== top.type) {
              stack.pop();
              top = undefined;
            }

            if (!top || indent > top.indent) {
              const list = document.createElement(type);

              if (type === "ol") {
                list.setAttribute("start", parseInt(item[2], 10));
              }

              const parentEntry = stack[stack.length - 1];
              (parentEntry ? parentEntry.li : container).appendChild(list);

              top = { indent, type, list, li: null };
              stack.push(top);
            }

            top.li = document.createElement("li");
            addInline(top.li, item[3]);
            top.list.appendChild(top.li);
            i++;
          } else if (!current.trim()) {
            // A blank line continues the list only if more of it follows
            let next = i + 1;
            while (next < lines.length && !lines[next].trim()) next++;

            if (next < lines.length && listLine.test(lines[next])) {
              i = next;
            } else {
              break;
            }
          } else if (/^\s+/.test(current) && !isBlockStart(lines, i)) {
            // Indented text belongs to the previous list item
            const li = stack[stack.length - 1].li;
            li.appendChild(document.createElement("br"));
            addInline(li, current.trim());
            i++;
          } else {
            break;
          }
        }
      } else if (quoteLine.test(line)) {
        // Quote (lines starting with >)
        const quoted = [];

        while (i < lines.length && quoteLine.test(lines[i])) {
          quoted.push(lines[i].replace(quoteLine, ""));
          i++;
        }

        const quote = document.createElement("blockquote");
        renderMarkdown(quoted.join("\n"), quote);
        container.appendChild(quote);
      } else {
        // Normal paragraph
        const paragraph = document.createElement("p");
        addInline(paragraph, line.trim());
        i++;

        while (i < lines.length && lines[i].trim() && !isBlockStart(lines, i)) {
          paragraph.appendChild(document.createElement("br"));
          addInline(paragraph, lines[i].trim());
          i++;
        }

        container.appendChild(paragraph);
      }
    }
  }

  // ---------- Chat ----------

  // Create a message safely: no HTML from the user or the AI is executed
  function addMessage(text, sender, isError = false) {
    const row = document.createElement("div");

    row.className =
      "message-row " +
      (sender === "user" ? "user-row" : "assistant-row");

    const content = document.createElement("div");
    content.className = "message-content";

    const label = document.createElement("div");
    label.className = "message-label";
    label.textContent =
      sender === "user" ? "YOU" : "STUDYBUDDY AI";

    const bubble = document.createElement("div");
    bubble.className =
      "message-bubble" + (isError ? " error" : "");

    // Format only real AI answers; show everything else as plain text
    if (sender === "assistant" && !isError) {
      bubble.classList.add("markdown-body");
      renderMarkdown(text, bubble);
    } else {
      bubble.textContent = text;
    }

    content.appendChild(label);
    content.appendChild(bubble);

    if (sender === "assistant") {
      const avatar = document.createElement("div");
      avatar.className = "message-avatar";
      avatar.textContent = "✦";

      row.appendChild(avatar);
      row.appendChild(content);
    } else {
      row.appendChild(content);
    }

    messagesContainer.appendChild(row);
    scrollToBottom();

    return row;
  }

  function scrollToBottom() {
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
  }

  function showTyping() {
    const row = document.createElement("div");
    row.className = "message-row assistant-row";

    const avatar = document.createElement("div");
    avatar.className = "message-avatar";
    avatar.textContent = "✦";

    const content = document.createElement("div");
    content.className = "message-content";

    const label = document.createElement("div");
    label.className = "message-label";
    label.textContent = "STUDYBUDDY AI";

    const bubble = document.createElement("div");
    bubble.className = "message-bubble";

    const dots = document.createElement("div");
    dots.className = "typing-indicator";

    for (let i = 0; i < 3; i++) {
      dots.appendChild(document.createElement("span"));
    }

    bubble.appendChild(dots);
    content.appendChild(label);
    content.appendChild(bubble);

    row.appendChild(avatar);
    row.appendChild(content);

    messagesContainer.appendChild(row);

    typingElement = row;
    scrollToBottom();
  }

  function hideTyping() {
    if (typingElement) {
      typingElement.remove();
      typingElement = null;
    }
  }

  function setWaiting(waiting) {
    isWaiting = waiting;
    sendButton.disabled = waiting;
    chatInput.disabled = waiting;

    sendButton.textContent = waiting ? "…" : "↑";
  }

  async function sendMessage(message) {
    const question = message.trim();

    // Don't send empty messages
    if (!question) {
      addMessage(
        "Please type a question first. I'm ready to help!",
        "assistant",
        true
      );
      return;
    }

    if (isWaiting) {
      return;
    }

    // Look it up each time, because "New chat" creates a new one
    const welcomeScreen = document.getElementById("welcome-screen");

    if (welcomeScreen) {
      welcomeScreen.remove();
    }

    addMessage(question, "user");

    chatInput.value = "";
    resizeInput();

    setWaiting(true);
    showTyping();

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          message: question
        })
      });

      let data;

      try {
        data = await response.json();
      } catch {
        throw new Error(
          "The server returned an invalid response. Please try again."
        );
      }

      if (!response.ok) {
        throw new Error(
          data.error ||
          "The AI tutor is having trouble. Please try again."
        );
      }

      if (!data.answer) {
        throw new Error(
          "I couldn't get an answer this time. Please try again."
        );
      }

      addMessage(data.answer, "assistant");
    } catch (error) {
      addMessage(
        error.message ||
          "Something went wrong. Please check your internet connection.",
        "assistant",
        true
      );
    } finally {
      hideTyping();
      setWaiting(false);
      chatInput.focus();
    }
  }

  chatForm.addEventListener("submit", (event) => {
    event.preventDefault();

    sendMessage(chatInput.value);
  });

  // Enter sends; Shift + Enter creates a new line
  chatInput.addEventListener("keydown", (event) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.isComposing
    ) {
      event.preventDefault();
      chatForm.requestSubmit();
    }
  });

  // Suggested questions
  document.querySelectorAll("[data-question]").forEach((button) => {
    button.addEventListener("click", () => {
      sendMessage(button.dataset.question);
    });
  });

  // Start a fresh conversation
  function clearConversation() {
    if (isWaiting) {
      return;
    }

    messagesContainer.innerHTML = "";

    const newWelcome = document.createElement("div");
    newWelcome.className = "welcome-screen";
    newWelcome.id = "welcome-screen";

    const icon = document.createElement("div");
    icon.className = "welcome-icon";
    icon.textContent = "✦";

    const eyebrow = document.createElement("div");
    eyebrow.className = "eyebrow";
    eyebrow.textContent = "LET'S FIGURE IT OUT";

    const heading = document.createElement("h2");
    heading.textContent = "What are we learning today?";

    const description = document.createElement("p");
    description.textContent =
      "Ask me anything about your engineering subjects. No question is too basic.";

    newWelcome.appendChild(icon);
    newWelcome.appendChild(eyebrow);
    newWelcome.appendChild(heading);
    newWelcome.appendChild(description);

    messagesContainer.appendChild(newWelcome);

    chatInput.value = "";
    resizeInput();
    chatInput.focus();
  }

  if (newChatButton) {
    newChatButton.addEventListener("click", clearConversation);
  }

  if (clearChatButton) {
    clearChatButton.addEventListener("click", clearConversation);
  }

  // Allow links from the home page to suggest a subject
  const params = new URLSearchParams(window.location.search);
  const topic = params.get("topic");

  if (topic) {
    chatInput.value = `Help me understand ${topic} in simple words.`;
    resizeInput();
    chatInput.focus();
  }
});
