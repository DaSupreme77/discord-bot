import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChatInputCommandInteraction,
  Client,
  ComponentType,
  EmbedBuilder,
  MessageFlags,
} from "discord.js";

function parseDuration(input: string): number | null {
  const match = input.trim().match(/^(\d+(?:\.\d+)?)\s*([smhd])$/i);
  if (!match) return null;
  const amount = parseFloat(match[1]);
  const unit = match[2].toLowerCase();
  const multipliers: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 };
  const seconds = amount * multipliers[unit];
  if (seconds < 5 || seconds > 7 * 86400) return null;
  return Math.floor(seconds);
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)}h`;
  return `${Math.round(seconds / 86400)}d`;
}

export async function handleSplitOrSteal(
  interaction: ChatInputCommandInteraction,
  _client: Client,
): Promise<void> {
  const prize = interaction.options.getString("prize", true);
  const durationInput = interaction.options.getString("duration", true);
  const message = interaction.options.getString("message") ?? "Good luck everyone!";
  const winnersCount = interaction.options.getInteger("winners") ?? 2;
  const decisionTimeInput = interaction.options.getString("decision_time") ?? "2m";

  const durationSeconds = parseDuration(durationInput);
  if (!durationSeconds) {
    await interaction.reply({
      content: `❌ Invalid duration **"${durationInput}"**. Use: \`30s\`, \`10m\`, \`2h\`, \`1d\`\nMin: **5s** | Max: **7d**`,
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const decisionSeconds = parseDuration(decisionTimeInput);
  if (!decisionSeconds) {
    await interaction.reply({
      content: `❌ Invalid decision time **"${decisionTimeInput}"**. Use: \`30s\`, \`5m\`, \`1h\`\nMin: **5s** | Max: **7d**`,
      flags: MessageFlags.Ephemeral,
    });
    return;
  }

  const endsAtSec = Math.floor((Date.now() + durationSeconds * 1000) / 1000);
  const entrants = new Set<string>();

  const buildEntryEmbed = (entries?: number) =>
    new EmbedBuilder()
      .setTitle("🎁 Split or Steal Giveaway!")
      .setColor(0x5865f2)
      .setDescription(message)
      .addFields(
        { name: "Prize", value: `**${prize}**`, inline: true },
        { name: "Winners", value: `${winnersCount}`, inline: true },
        { name: "Ends", value: `<t:${endsAtSec}:R>`, inline: true },
        { name: "Hosted by", value: `<@${interaction.user.id}>`, inline: true },
        ...(entries !== undefined ? [{ name: "Entries", value: `${entries}`, inline: true }] : []),
      )
      .setFooter({ text: "Click the button to enter!" })
      .setTimestamp();

  const { resource } = await interaction.reply({
    embeds: [buildEntryEmbed()],
    components: [
      new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder().setCustomId("sos_enter").setLabel("🎉 Enter Giveaway").setStyle(ButtonStyle.Success),
      ),
    ],
    withResponse: true,
  });

  const response = resource!.message!;

  const entryCollector = response.createMessageComponentCollector({
    componentType: ComponentType.Button,
    filter: (i) => i.customId === "sos_enter",
    time: durationSeconds * 1000,
  });

  entryCollector.on("collect", async (btn) => {
    if (entrants.has(btn.user.id)) {
      await btn.reply({ content: "You have already entered!", flags: MessageFlags.Ephemeral });
      return;
    }
    entrants.add(btn.user.id);
    await btn.update({ embeds: [buildEntryEmbed(entrants.size)] });
  });

  entryCollector.on("end", async () => {
    try {
      if (entrants.size === 0) {
        await interaction.editReply({
          embeds: [new EmbedBuilder().setTitle("🎁 Giveaway Ended").setColor(0xed4245).setDescription("No one entered. Better luck next time!").addFields({ name: "Prize", value: `**${prize}**` })],
          components: [],
        });
        return;
      }

      const selected = [...entrants].sort(() => Math.random() - 0.5).slice(0, Math.min(winnersCount, entrants.size));
      const winnersText = selected.map((id) => `<@${id}>`).join(", ");
      const decisions = new Map<string, "split" | "steal">();

      await interaction.editReply({
        embeds: [
          new EmbedBuilder()
            .setTitle("🎁 Giveaway Ended — Split or Steal!")
            .setColor(0xfee75c)
            .setDescription(
              `Congratulations ${winnersText}! 🎉\n\n` +
              `You have **${formatDuration(decisionSeconds)}** to decide:\n` +
              `🤝 **Split** — All winners share equally.\n` +
              `💰 **Steal** — If only you steal, you take everything. Multiple steals = nobody wins.\n\n` +
              `Your choice is secret!`,
            )
            .addFields({ name: "Prize", value: `**${prize}**`, inline: true })
            .setFooter({ text: "Only winners can press the buttons!" })
            .setTimestamp(),
        ],
        components: [
          new ActionRowBuilder<ButtonBuilder>().addComponents(
            new ButtonBuilder().setCustomId("sos_split").setLabel("🤝 Split").setStyle(ButtonStyle.Primary),
            new ButtonBuilder().setCustomId("sos_steal").setLabel("💰 Steal").setStyle(ButtonStyle.Danger),
          ),
        ],
      });

      await interaction.followUp({
        content: `🎉 Congratulations ${winnersText}! You won the **${prize}** giveaway! Scroll up and use the **Split or Steal** buttons — you have **${formatDuration(decisionSeconds)}** to decide!`,
      });

      const freshMsg = await interaction.fetchReply();
      const decisionCollector = freshMsg.createMessageComponentCollector({
        componentType: ComponentType.Button,
        filter: (i) => ["sos_split", "sos_steal"].includes(i.customId),
        time: decisionSeconds * 1000,
      });

      decisionCollector.on("collect", async (btn) => {
        if (!selected.includes(btn.user.id)) {
          await btn.reply({ content: "Only winners can make a decision!", flags: MessageFlags.Ephemeral });
          return;
        }
        if (decisions.has(btn.user.id)) {
          await btn.reply({ content: "You already decided!", flags: MessageFlags.Ephemeral });
          return;
        }
        const choice = btn.customId === "sos_split" ? "split" : "steal";
        decisions.set(btn.user.id, choice);
        const remaining = selected.filter((id) => !decisions.has(id)).length;
        await btn.reply({
          content: `You chose **${choice === "split" ? "🤝 Split" : "💰 Steal"}**!${remaining > 0 ? ` Waiting for ${remaining} more...` : " All decisions in!"}`,
          flags: MessageFlags.Ephemeral,
        });
        if (decisions.size === selected.length) decisionCollector.stop("all_decided");
      });

      decisionCollector.on("end", async () => {
        try {
          selected.forEach((id) => { if (!decisions.has(id)) decisions.set(id, "split"); });
          const stealers = selected.filter((id) => decisions.get(id) === "steal");

          let title: string, desc: string, color: number;
          if (stealers.length === 0) {
            title = "🤝 Everyone Split!";
            desc = `All winners chose to split! **${prize}** is shared among ${selected.map((id) => `<@${id}>`).join(", ")}.`;
            color = 0x57f287;
          } else if (stealers.length === 1) {
            title = "💰 Steal!";
            desc = `<@${stealers[0]}> stole everything! They take all of **${prize}**!`;
            color = 0xed4245;
          } else {
            title = "💥 Everyone Loses!";
            desc = `${stealers.map((id) => `<@${id}>`).join(", ")} all tried to steal — **nobody wins** the prize **${prize}**!`;
            color = 0xfee75c;
          }

          const summary = selected.map((id) => `<@${id}>: ${decisions.get(id) === "steal" ? "💰 Steal" : "🤝 Split"}`).join("\n");
          await interaction.editReply({
            embeds: [new EmbedBuilder().setTitle(title).setColor(color).setDescription(desc).addFields({ name: "Final Decisions", value: summary }).setTimestamp()],
            components: [],
          });
        } catch (err) {
          console.error("Error resolving decisions:", err);
        }
      });
    } catch (err) {
      console.error("Error ending giveaway:", err);
    }
  });
}
