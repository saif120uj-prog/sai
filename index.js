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
  console.log(`Logged in as ${client.user.tag}`);
  const rest = new REST({ version: '10' }).setToken(token);

  try {
    await rest.put(Routes.applicationCommands(client.user.id), {
      body: commands
    });
    console.log('Slash command /setprofile registered.');
  } catch (error) {
    console.error('Failed to register command:', error);
  }
});

client.on('interactionCreate', async (interaction) => {
  if (interaction.isButton() && interaction.customId.startsWith('dm_files:')) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    try {
      const id = interaction.customId.slice('dm_files:'.length);
      const entry = assetStore.get(id);

      if (!entry?.bannerUrl || !entry?.avatarUrl) {
        await interaction.editReply({
          content: 'Button expired after restart. Run /setprofile again.'
        });
        return;
      }

      const [bannerFile, avatarFile] = await Promise.all([
        fetchImageAttachment(entry.bannerUrl, 'banner.png'),
        fetchImageAttachment(entry.avatarUrl, 'avatar.png')
      ]);

      await interaction.user.send({ files: [bannerFile] });
      await interaction.user.send({ files: [avatarFile] });

      await interaction.editReply({
        content: 'Sent banner and avatar separately to your DMs.'
      });
    } catch (error) {
      console.error('DM send error:', error);
      await interaction.editReply({
        content: 'Could not send images to your DMs. Make sure your DMs are open.'
      });
    }
    return;
  }

  if (!interaction.isChatInputCommand()) return;
