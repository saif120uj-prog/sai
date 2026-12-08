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

async function createBannerProfileImage(bannerUrl, avatarUrl) {
  const width = 1000;
  const height = 420;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  // الخلفية الداكنة
  ctx.fillStyle = '#141518';
  ctx.fillRect(0, 0, width, height);

  // البنر العلوي (960x320)
  const banner = await loadImage(bannerUrl);
  const bannerWidth = 960;
  const bannerHeight = 320;
  const bannerX = Math.floor((width - bannerWidth) / 2);
  const bannerY = 40;
  ctx.drawImage(banner, bannerX, bannerY, bannerWidth, bannerHeight);

  // الأفاتار الدائري (220px) مع إطار داكن (8px)
  const avatarSize = 220;
  const borderWidth = 8;
  const totalAvatarSize = avatarSize + borderWidth * 2;
  const avatarCenterX = bannerX - 30 + Math.floor(totalAvatarSize / 2);
  const avatarCenterY = bannerY + bannerHeight - 10;

  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarCenterX, avatarCenterY, Math.floor(totalAvatarSize / 2), 0, Math.PI * 2);
  ctx.fillStyle = '#282a30';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(avatarCenterX, avatarCenterY, Math.floor(avatarSize / 2), 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  const avatar = await loadImage(avatarUrl);
  ctx.drawImage(
    avatar,
    avatarCenterX - Math.floor(avatarSize / 2),
    avatarCenterY - Math.floor(avatarSize / 2),
    avatarSize,
    avatarSize
  );
  ctx.restore();

  return canvas.toBuffer('image/jpeg', { quality: 0.95 });
}

function createDownloadRow(bannerUrl, avatarUrl) {
  const customId = `dl_ba:${JSON.stringify({ b: bannerUrl, a: avatarUrl })}`;

  // ديسكورد يحدد طول customId بحد أقصى 100 حرف
  if (customId.length > 100) {
    return null;
  }

  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(customId)
      .setLabel('DL')
      .setStyle(ButtonStyle.Secondary)
  );
}

async function fetchAttachment(url, filename) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} while fetching ${filename}`);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  return new AttachmentBuilder(buffer, { name: filename });
}

const commands = [
  new SlashCommandBuilder()
    .setName('setprofile')
    .setDescription('Send combined banner and avatar preview to a selected channel')
    .addStringOption((option) =>
      option
        .setName('banner_url')
        .setDescription('Direct banner image URL')
        .setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName('avatar_url')
        .setDescription('Direct avatar image URL')
        .setRequired(true)
    )
    .addChannelOption((option) =>
      option
        .setName('channel')
        .setDescription('Target text channel')
        .addChannelTypes(ChannelType.GuildText)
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
    console.error('Failed to register /setprofile:', error);
  }
});

client.on('interactionCreate', async (interaction) => {
  if (interaction.isButton() && interaction.customId.startsWith('dl_ba:')) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    try {
      const { b: bannerUrl, a: avatarUrl } = JSON.parse(
        interaction.customId.slice('dl_ba:'.length)
      );

      const [bannerFile, avatarFile] = await Promise.all([
        fetchAttachment(bannerUrl, 'banner.png'),
        fetchAttachment(avatarUrl, 'avatar.png')
      ]);

      await interaction.user.send({ files: [bannerFile, avatarFile] });
      await interaction.editReply({ content: 'Sent banner and avatar to your DMs.' });
    } catch (error) {
      console.error('DM send error:', error);
      await interaction.editReply({
        content: 'Could not send images to your DMs. Check your DM privacy settings.'
      });
    }
    return;
  }

  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName !== 'setprofile') return;

  const bannerUrl = interaction.options.getString('banner_url', true).trim();
  const avatarUrl = interaction.options.getString('avatar_url', true).trim();
  const channel = interaction.options.getChannel('channel', true);

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  try {
    const cardBuffer = await createBannerProfileImage(bannerUrl, avatarUrl);
    const previewFile = new AttachmentBuilder(cardBuffer, { name: 'profile_preview.jpg' });
    const row = createDownloadRow(bannerUrl, avatarUrl);

    await channel.send({
      files: [previewFile],
      components: row ? [row] : []
    });

    await interaction.editReply({ content: `Sent to <#${channel.id}>.` });
  } catch (error) {
    console.error('setprofile error:', error);
    await interaction.editReply({
      content: 'Failed to process images. Ensure both URLs are direct image links.'
    });
  }
});

process.on('unhandledRejection', (err) => {
  console.error('Unhandled rejection:', err);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
});

client.login(token).catch((error) => {
  console.error('Failed to login:', error);
  process.exit(1);
});
