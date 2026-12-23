# Architecture

One small Node server holds the whole game; every phone is a screen that sends taps and draws what it's sent. The same server runs in two places: a PC with a tunnel for online game nights, and the Pixel's hotspot on the plane. (Also published as a page: https://claude.ai/artifact/Ybt5XBTwALqh3YMUpEerb6, private to the owner.)

## Game night online (Phase 6)

The game runs on the PC; a free Cloudflare quick tunnel gives it a public https link. Steps: `docs/ONLINE_PLAYTEST.md`.

```mermaid
flowchart LR
  subgraph PC["Your Windows PC"]
    S["Game server<br/>Node, port 3000<br/>static files + WebSocket"]
    A["Admin page<br/>localhost:3000/admin"]
    D[("saves/<br/>after every move")]
    T["cloudflared<br/>quick tunnel"]
    A --- S
    S --- D
    T -->|localhost:3000| S
  end
  CF(("Cloudflare<br/>xyz.trycloudflare.com"))
  M["Mom's iPhone<br/>Safari"]
  Z["Sis's iPhone<br/>Safari"]
  Y["Your phone"]
  T <-->|outbound tunnel| CF
  M <-->|https + wss| CF
  Z <-->|https + wss| CF
  Y <-->|https + wss| CF
```

## Game day on the plane (Phase 8)

No internet. The Pixel makes its own Wi-Fi and runs the server; iPhones join at http://catan.local:3000, which the server answers with the hotspot's current address. Steps: `docs/GAME_DAY.md`.

```mermaid
flowchart LR
  subgraph PX["Pixel 2 (Android 10) on the power bank"]
    W["Start / Stop Catan<br/>home-screen buttons"]
    subgraph TX["Termux"]
      S["Game server<br/>Node 24, port 3000"]
      N["catan.local answerer<br/>multicast DNS, port 5353"]
      D[("saves/")]
    end
    C["Chrome: admin page<br/>localhost:3000/admin"]
    H["Hotspot: CatanGame<br/>192.168.43.x (changes)"]
    W -->|wake lock + start| S
    S --- N
    S --- D
    C --- S
  end
  P1["iPhone 1<br/>bookmark: catan.local:3000"]
  P2["iPhone 2"]
  P3["iPhone 3"]
  P1 <-->|Wi-Fi| H
  P2 <-->|Wi-Fi| H
  P3 <-->|Wi-Fi| H
  H --- S
  H --- N
```

## How the software fits together

The rules live in one pure engine (`shared/`) that runs unchanged on the server and in the browser (pass and play).

```mermaid
flowchart TB
  subgraph CL["client/ (each phone's browser)"]
    APP["app.js<br/>lobby, game, trade, chat, recap"]
    BRD["board.js<br/>SVG board"]
    NET["net.js<br/>WebSocket, reconnect"]
    LOC["local-net.js<br/>pass and play"]
    ADM["admin.html / admin.js"]
    THM["theme.js + themes.css<br/>Look for every phone"]
  end
  subgraph SV["server/ (Node)"]
    IDX["index.js<br/>HTTP + WebSocket + admin"]
    SES["session.js<br/>seats, tokens, checks"]
    STO["store.js<br/>atomic saves, 20 snapshots"]
    MD["mdns.js<br/>catan.local"]
    BOT["bots.js<br/>computer players"]
    CHT["chat.js<br/>private messages"]
  end
  subgraph SH["shared/ (pure rules engine, no network or clock)"]
    ENG["engine.js<br/>applyAction(state, action)"]
    VW["views.js<br/>per-player view"]
    MOD["modules: pot, walls"]
    MAP["boards: 11 maps<br/>(4 test maps)"]
    AI["bots.js: decisions"]
    TL["themes.js: the looks"]
  end
  APP --- BRD
  APP --> NET
  APP --> LOC
  NET <-->|intents / views| IDX
  ADM <-->|admin ops| IDX
  IDX --> SES --> ENG
  SES --> STO
  IDX --> MD
  IDX --> CHT
  APP --- THM
  ADM --- THM
  THM --- TL
  IDX --> BOT --> AI
  IDX --> VW
  LOC --> ENG
  ENG --- MOD
  ENG --- MAP
```

## The path of one move

1. **Tap:** the phone sends an intent (for example build road) with a unique `clientActionId` and the `expectedVersion` it saw.
2. **Check:** the server rejects repeats and stale versions.
3. **Apply:** `applyAction(state, action)` checks the rules and returns the new state or an error.
4. **Save:** the state is written to disk at once (atomic save, last 20 snapshots kept).
5. **Show:** each phone gets its own view: its own cards, everyone else's as counts only.

## Chat and themes

- **Chat** is not part of the game: a `chat` message goes to `server/chat.js`, which keeps it in memory (not in saves) and sends it only to the sender and the recipient. Phones get their history back on reconnect (`chatHistory`).
- **Main lobby:** `picked` and `votes` in the session (saved with the lobby). While `picked` is null, phones show the main lobby; the admin's `pickGame` moves everyone to that game's start page. The list lives in `shared/games.js`; `server/games.js` connects each game's engine to the server, and `client/leadville.js` shows Leadville-opoly's screen (`property-game/`).
- **Themes:** the admin's choice is a lobby setting (`setTheme`, saved with the lobby); every phone applies it from its view, and remembers it for pass and play. The list lives in `shared/themes.js`; the looks are CSS in `client/themes.css`.
