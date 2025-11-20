const WebSocket = require("ws");
const readline = require("readline");

try {
  require("dotenv").config();
} catch {}

const url = "wss://api.openai.com/v1/realtime?model=gpt-realtime";
const ws = new WebSocket(url, {
  headers: {
    Authorization: "Bearer " + process.env.OPENAI_API_KEY,
    "OpenAI-Beta": "realtime=v1",
  },
});

// Console input
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
  prompt: "> ",
});

ws.on("open", () => {
  console.log("Verbonden met websocket");
  console.log("Typ een bericht en druk op Enter");
  console.log("Gebruik /exit om af te sluiten");

  rl.prompt();
});

ws.on("message", (message) => {
  const event = JSON.parse(message.toString());

  switch (event.type) {
    case "session.created":
      console.log("(session.created ontvangen)");
      break;

    case "conversation.item.created":
      // kun je desnoods loggen voor debug
      break;

    case "response.text.delta":
    case "response.output_text.delta":
      // tekst streaming
      process.stdout.write(event.delta);
      break;

    case "response.text.done":
    case "response.output_text.done":
      // klaar met tekst
      process.stdout.write("\n");
      rl.prompt();
      break;

    case "response.done":
      // hele response klaar
      break;

    case "error":
      console.error("ERROR from server:", JSON.stringify(event, null, 2));
      break;

    default:
      // tijdelijk aan laten voor debug, als het eenmaal werkt kun je dit uitzetten
      console.log("Event:", event.type, JSON.stringify(event, null, 2));
  }
});

// Elke regel uit de console versturen als user message
rl.on("line", (line) => {
  const text = line.trim();

  if (text === "") {
    rl.prompt();
    return;
  }

  if (text === "/exit") {
    console.log("Verbinding wordt gesloten");
    ws.close();
    rl.close();
    return;
  }

  // 1) user bericht in de conversation stoppen
  const userEvent = {
    type: "conversation.item.create",
    item: {
      type: "message",
      role: "user",
      content: [
        {
          type: "input_text",
          text,
        },
      ],
    },
  };
  ws.send(JSON.stringify(userEvent));

  // 2) model vragen om een response
  const responseEvent = {
    type: "response.create",
    response: {
      modalities: ["text"],
      instructions:
        "Je bent een behulpzame assistent. Antwoord kort en in het Nederlands.",
    },
  };
  ws.send(JSON.stringify(responseEvent));
});

// Als de verbinding sluit
ws.on("close", () => {
  console.log("\nWebsocket gesloten");
  rl.close();
});

// Fouten op de socket zelf
ws.on("error", (err) => {
  console.error("WebSocket error:", err);
});
