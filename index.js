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

const mediaStore = new Map();
let mediaCounter = 0;

function buildSaveButtonRow(bannerUrl, avatarUrl) {
  mediaCounter += 1;
  const id = String(mediaCounter);
  mediaStore.set(id, { bannerUrl, avatarUrl });

  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(`s_dm:${id}`)
      .setLabel('s')
      .setStyle(ButtonStyle.Secondary)
  );
}

async function toFileAttachment(url, filename) {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Failed to fetch ${filename}: HTTP ${response.status}`);
  }
  const buffer = Buffer.from(await response.arrayBuffer());
  return new AttachmentBuilder(buffer, { name: filename });
}

const commands = [
  new SlashCommandBuilder()
    .setName('setprofile')
    .setDescription('Upload banner and avatar files from your device with button s')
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
        .setDescription('Select banner file from your device')
        .setRequired(true)
    )
    .addAttachmentOption((option) =>
      option
        .setName('avatar')
        .setDescription('Select avatar file from your device')
        .setRequired(true
