import { Client, GatewayIntentBits, Events, ChatInputCommandInteraction } from "discord.js";
import { handleBlackjack } from "./blackjack.js";
import { handleSplitOrSteal } from "./splitorsteal.js";
import { registerCommands } from "./commands.js";

const token = process.env["DISCORD_TOKEN"];
if (!token) {
  console.error("❌ DISCORD_TOKEN is not set. Please add it to your environment variables.");
  process.exit(1);
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

client.once(Events.ClientReady, async (ready) => {
  console.log(`✅ Bot is online as ${ready.user.tag}`);
  await registerCommands(ready.user.id, token);
});

client.on(Events.InteractionCreate, async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  const cmd = interaction as ChatInputCommandInteraction;
  try {
    if (cmd.commandName === "blackjack") await handleBlackjack(cmd);
    else if (cmd.commandName === "splitorsteal") await handleSplitOrSteal(cmd, client);
  } catch (err) {
    console.error(`Error in /${cmd.commandName}:`, err);
    const msg = { content: "An error occurred. Please try again.", flags: 64 };
    if (cmd.replied || cmd.deferred) await cmd.followUp(msg).catch(() => null);
    else await cmd.reply(msg).catch(() => null);
  }
});

client.login(token);
