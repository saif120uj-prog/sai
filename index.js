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
const { createCanvas, loadImage } = require('canvas');

const token = process.env.TOKEN;

if (!token) {
  console.error('Missing TOKEN environment variable.');
  process.exit(1);
}

const assetStore = new Map();
let assetCounter = 0;

async function buildProfileCard(bannerUrl, avatarUrl) {
  const width = 900;
  const height = 520;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#060608';
  ctx.fillRect(0, 0, width, height);

  const bannerImg = await loadImage(bannerUrl);
  ctx.drawImage(bannerImg, 0, 0, width, 340);

  ctx.fillStyle = '#060608';
  ctx.fillRect(0, 340, width, 180);

  const avatarRadius = 92;
  const avatarCenterX = 155;
  const avatarCenterY = 335;

  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarCenterX, avatarCenterY, avatarRadius + 8, 0, Math.PI * 2);
  ctx.fillStyle = '#060608';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(avatarCenterX, avatarCenterY, avatarRadius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  const avatarImg = await loadImage(avatarUrl);
  ctx.drawImage(
    avatarImg,
    avatarCenterX - avatarRadius,
    avatarCenterY - avatarRadius,
    avatarRadius * 2,
    avatarRadius * 2
  );
  ctx.restore();

  const badgeX = avatarCenterX + 62;
  const badgeY = avatarCenterY + 62;

  ctx.beginPath();
  ctx.arc(badgeX, badgeY, 26, 0, Math.PI * 2);
  ctx.fillStyle = '#060608';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(badgeX, badgeY, 19, 0, Math.PI * 2);
  ctx.fillStyle = '#ed4245';
  ctx.fill();

  ctx.fillStyle = '#060608';
  ctx.fillRect(badgeX - 10, badgeY - 3, 20, 6);

  return canvas.toBuffer('image/png');
}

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
    .setDescription('Upload banner and avatar files and post profile card to a channel')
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
        .setRequired(true)
    )
    .toJSON()
];

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

client.once('ready', async () => {
  console
