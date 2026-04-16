import { REST, Routes } from "discord.js";

const commands = [
  {
    name: "blackjack",
    description: "Play a game of Blackjack against the dealer!",
  },
  {
    name: "splitorsteal",
    description: "Start a Split or Steal giveaway!",
    options: [
      {
        type: 3,
        name: "prize",
        description: "What is the prize?",
        required: true,
      },
      {
        type: 3,
        name: "duration",
        description: "How long? e.g. 30s, 10m, 2h, 1d (s=seconds, m=minutes, h=hours, d=days)",
        required: true,
      },
      {
        type: 3,
        name: "message",
        description: "Custom message to display with the giveaway",
        required: false,
      },
      {
        type: 3,
        name: "decision_time",
        description: "How long winners have to decide Split or Steal (default: 2m). e.g. 30s, 5m, 1h",
        required: false,
      },
      {
        type: 4,
        name: "winners",
        description: "How many winners to pick? (default: 2)",
        required: false,
        min_value: 2,
        max_value: 10,
      },
    ],
  },
];

export async function registerCommands(clientId: string, token: string): Promise<void> {
  const rest = new REST({ version: "10" }).setToken(token);
  const guildId = process.env["DISCORD_GUILD_ID"];

  try {
    if (guildId) {
      console.log("Registering slash commands for guild (instant)...");
      await rest.put(Routes.applicationGuildCommands(clientId, guildId), { body: commands });
      console.log("Guild slash commands registered successfully.");
    } else {
      console.log("Registering slash commands globally...");
      await rest.put(Routes.applicationCommands(clientId), { body: commands });
      console.log("Global slash commands registered successfully.");
    }
  } catch (err) {
    console.error("Failed to register slash commands:", err);
  }
}
