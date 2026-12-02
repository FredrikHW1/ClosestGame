# Making CLOSEST work on school Wi-Fi

**Why it breaks:** CLOSEST has no game server. Players' browsers talk straight to the host's browser. At home that's allowed, but most school networks block this kind of direct traffic. They only let normal websites through, on port 443.

**The fix:** a *relay*. When a direct connection is blocked, the game travels through Cloudflare's relay over port 443, which looks like any secure website. You need two things from Cloudflare:

1. **A TURN key.** This is your relay account.
2. **A tiny Worker** (the file `relay/turn-worker.js`). It hands players short-lived relay passwords, so your real key never appears in the game.

**Cost:** Cloudflare's relay includes 1,000 GB free per month, and a game of CLOSEST uses only a few MB. Workers are free for up to 100,000 requests a day. The game only uses the relay when a direct connection is impossible.

> **Keep your TURN key ID and API token private.** You only paste them into Cloudflare, never into the game, GitHub or a chat. The Worker's web address is not secret.

---

## Step 1: Create a free Cloudflare account

Go to **https://dash.cloudflare.com/sign-up** and sign up. You don't need a website or domain.

## Step 2: Create a TURN key

1. In the Cloudflare dashboard's left menu, open **Realtime** (sometimes shown as *Calls*), then **TURN Server**.
2. Click **Create**, and name it `closest`.
3. Cloudflare shows a **Turn Token ID** and an **API Token**. Keep this page open; you need both in step 4. The API token is shown only once.

## Step 3: Create the Worker

1. In the left menu, open **Workers & Pages** → **Create** → **Create Worker** (pick the "Hello World" starter).
2. Name it `closest-relay` and click **Deploy**.
3. Click **Edit code**. Delete everything in the editor, then put in the full contents of `relay/turn-worker.js` from the game folder. Click **Deploy**.

## Step 4: Give the Worker its secrets

In your Worker, open **Settings** → **Variables and Secrets** → **Add**. Add these three:

| Type   | Name                 | Value                                          |
|--------|----------------------|------------------------------------------------|
| Secret | `TURN_KEY_ID`        | the **Turn Token ID** from step 2              |
| Secret | `TURN_KEY_API_TOKEN` | the **API Token** from step 2                  |
| Text   | `ALLOWED_ORIGINS`    | `https://fredrikhw1.github.io`                 |

`ALLOWED_ORIGINS` stops other websites from using your relay. Click **Deploy** (or **Save and deploy**).

## Step 5: Test the Worker

Copy the Worker's address from the top of its page. It looks like `https://closest-relay.YOURNAME.workers.dev`. Open it in a new tab:

- `{"iceServers":[...]}`: it works.
- `worker secrets missing`: check the names in step 4. They must match exactly.
- `cloudflare answered 401`: the Turn Token ID or API token is wrong. Create a new TURN key and update both secrets.

## Step 6: Tell the game about it

In your GitHub repo (`FredrikHW1/ClosestGame`):

1. Click **Add file** → **Create new file**.
2. Name it `relay.txt`.
3. Put your Worker's address in it (just the address, one line).
4. Click **Commit changes**.

Wait a minute for GitHub Pages to update.

## Step 7: Check it

Open your game, then tap **network check** at the bottom of the start screen. **Relay (port 443)** should say **working**. That's it. Now it works at school too.

---

### Questions

**Do players need to do anything?** No. Everyone just opens your normal link.

**Does it slow the game down?** No. It only kicks in when a direct connection is blocked, and the game sends very little data.

**Can I try a relay without changing files?** Yes. Add `?turn=` and your Worker address to the game link, for example
`https://fredrikhw1.github.io/ClosestGame/?turn=https://closest-relay.YOURNAME.workers.dev`

**Network check says "Matchmaking blocked".** That network also blocks the matchmaking service, so CLOSEST can't start there. This is rare; try a phone hotspot.
