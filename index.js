const {
  Client,
  GatewayIntentBits,
  SlashCommandBuilder,
  REST,
  Routes,
  AttachmentBuilder,
  ChannelType,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags
} = require('discord.js');

const token = process.env.TOKEN;

if (!token) {
  console.error('Missing TOKEN environment variable.');
  process.exit(1);
}

const assetStore = new Map();
let assetCounter = 0;

function createDmRow(bannerUrl, avatarUrl) {
  assetCounter += 1;
  const id = String(assetCounter);
  assetStore.set(id, { bannerUrl, avatarUrl });

  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`dm_files:${id}`)
      .setLabel('s')
      .setStyle(ButtonStyle.Secondary)
  );
}

async function fetchImageAttachment(url, filename) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} loading ${filename}`);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  return new AttachmentBuilder(buffer, { name: filename });
}

const commands = [
  new SlashCommandBuilder()
    .setName('setprofile')
    .setDescription('Upload banner and avatar and post them with button s')
    .addChannelOption((option) =>
      option
        .setName('channel')
        .setDescription('Target text channel')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true)
    )
    .addAttachmentOption((option) =>
      option
        .setName('banner')
        .setDescription('Upload banner image')
        .setRequired(true)
    )
    .addAttachmentOption((option) =>
      option
        .setName('avatar')
        .setDescription('Upload avatar image')
        .
