# Discord Bot — Blackjack & Split or Steal

## Setup

1. Install dependencies:
   ```
   npm install
   ```

2. Create a `.env` file (copy from `.env.example`):
   ```
   DISCORD_TOKEN=your_bot_token_here
   DISCORD_GUILD_ID=your_server_id_here
   ```

3. Build and run:
   ```
   npm run dev
   ```

## Deploy to Railway (free, 24/7)

1. Push this folder to a GitHub repository
2. Go to [railway.app](https://railway.app) and sign in with GitHub
3. Click **New Project → Deploy from GitHub repo**
4. Add your environment variables in Railway dashboard:
   - `DISCORD_TOKEN` = your bot token
   - `DISCORD_GUILD_ID` = your server ID
5. Set start command: `npm start`
6. Done — your bot runs 24/7!

## Commands

- `/blackjack` — Play blackjack with Hit/Stand buttons
- `/splitorsteal prize: duration: [message:] [decision_time:] [winners:]` — Start a giveaway
  - Duration format: `30s`, `10m`, `2h`, `1d`
