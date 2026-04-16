import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChatInputCommandInteraction,
  ComponentType,
  EmbedBuilder,
} from "discord.js";

type Card = { suit: string; value: string };

const SUITS = ["♠", "♥", "♦", "♣"];
const VALUES = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

function buildDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const value of VALUES) {
      deck.push({ suit, value });
    }
  }
  return deck.sort(() => Math.random() - 0.5);
}

function cardValue(card: Card): number {
  if (["J", "Q", "K"].includes(card.value)) return 10;
  if (card.value === "A") return 11;
  return parseInt(card.value);
}

function handTotal(hand: Card[]): number {
  let total = hand.reduce((sum, c) => sum + cardValue(c), 0);
  let aces = hand.filter((c) => c.value === "A").length;
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return total;
}

function formatHand(hand: Card[], hideSecond = false): string {
  return hand
    .map((c, i) => (hideSecond && i === 1 ? "🂠" : `${c.value}${c.suit}`))
    .join("  ");
}

function buildGameEmbed(
  playerHand: Card[],
  dealerHand: Card[],
  status: string,
  hideDealer = true,
): EmbedBuilder {
  const playerTotal = handTotal(playerHand);
  const dealerTotal = hideDealer ? cardValue(dealerHand[0]) : handTotal(dealerHand);

  const colorMap: Record<string, number> = {
    win: 0x57f287, lose: 0xed4245, push: 0xfee75c,
    bust: 0xed4245, blackjack: 0x57f287, dealer_bust: 0x57f287,
  };

  const embed = new EmbedBuilder()
    .setTitle("🃏 Blackjack")
    .setColor(hideDealer ? 0x2b2d31 : (colorMap[status] ?? 0x2b2d31))
    .addFields(
      {
        name: `Dealer's Hand ${hideDealer ? `(showing ${dealerTotal})` : `(${dealerTotal})`}`,
        value: formatHand(dealerHand, hideDealer),
      },
      {
        name: `Your Hand (${playerTotal})`,
        value: formatHand(playerHand),
      },
    );

  if (!hideDealer) {
    const messages: Record<string, string> = {
      win: "🎉 You win!",
      lose: "💀 You lose!",
      push: "🤝 Push! It's a tie.",
      bust: "💥 You busted!",
      blackjack: "🌟 Blackjack! You win!",
      dealer_bust: "🎉 Dealer busted! You win!",
    };
    embed.setDescription(messages[status] ?? status);
  } else {
    embed.setDescription(status);
  }

  return embed;
}

function buildButtons(disabled = false): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder()
      .setCustomId("bj_hit")
      .setLabel("Hit")
      .setStyle(ButtonStyle.Primary)
      .setDisabled(disabled),
    new ButtonBuilder()
      .setCustomId("bj_stand")
      .setLabel("Stand")
      .setStyle(ButtonStyle.Secondary)
      .setDisabled(disabled),
  );
}

export async function handleBlackjack(interaction: ChatInputCommandInteraction): Promise<void> {
  const deck = buildDeck();
  const playerHand: Card[] = [deck.pop()!, deck.pop()!];
  const dealerHand: Card[] = [deck.pop()!, deck.pop()!];

  if (handTotal(playerHand) === 21) {
    const embed = buildGameEmbed(playerHand, dealerHand, "blackjack", false);
    await interaction.reply({ embeds: [embed] });
    return;
  }

  const embed = buildGameEmbed(playerHand, dealerHand, "Use the buttons to Hit or Stand.", true);
  const { resource } = await interaction.reply({
    embeds: [embed],
    components: [buildButtons()],
    withResponse: true,
  });
  const response = resource!.message!;

  const collector = response.createMessageComponentCollector({
    componentType: ComponentType.Button,
    filter: (i) => i.user.id === interaction.user.id,
    time: 120_000,
  });

  collector.on("collect", async (btn) => {
    if (btn.customId === "bj_hit") {
      playerHand.push(deck.pop()!);
      const total = handTotal(playerHand);

      if (total > 21) {
        await btn.update({ embeds: [buildGameEmbed(playerHand, dealerHand, "bust", false)], components: [buildButtons(true)] });
        collector.stop();
        return;
      }
      if (total === 21) {
        let dt = handTotal(dealerHand);
        while (dt < 17) { dealerHand.push(deck.pop()!); dt = handTotal(dealerHand); }
        const s = dt > 21 ? "dealer_bust" : total > dt ? "win" : total === dt ? "push" : "lose";
        await btn.update({ embeds: [buildGameEmbed(playerHand, dealerHand, s, false)], components: [buildButtons(true)] });
        collector.stop();
        return;
      }
      await btn.update({ embeds: [buildGameEmbed(playerHand, dealerHand, "Use the buttons to Hit or Stand.", true)], components: [buildButtons()] });
    } else if (btn.customId === "bj_stand") {
      let dt = handTotal(dealerHand);
      while (dt < 17) { dealerHand.push(deck.pop()!); dt = handTotal(dealerHand); }
      const pf = handTotal(playerHand);
      const s = dt > 21 ? "dealer_bust" : pf > dt ? "win" : pf === dt ? "push" : "lose";
      await btn.update({ embeds: [buildGameEmbed(playerHand, dealerHand, s, false)], components: [buildButtons(true)] });
      collector.stop();
    }
  });

  collector.on("end", async (_, reason) => {
    if (reason === "time") {
      await interaction.editReply({ embeds: [buildGameEmbed(playerHand, dealerHand, "⏰ Game timed out.", false)], components: [buildButtons(true)] });
    }
  });
}
