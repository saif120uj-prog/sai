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
  ButtonStyle
} = require('discord.js');
const { createCanvas, loadImage } = require('canvas');

const token = process.env.TOKEN;

if (!token) {
  console.error('Missing TOKEN environment variable.');
  process.exit(1);
}

async function buildProfileCard(bannerSource, avatarSource) {
  const width = 900;
  const height = 520;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  // الخلفية السوداء الكاملة
  ctx.fillStyle = '#060608';
  ctx.fillRect(0, 0, width, height);

  // البنر العلوي
  const bannerImg = await loadImage(bannerSource);
  ctx.drawImage(bannerImg, 0, 0, width, 340);

  // القسم السفلي الأسود
  ctx.fillStyle = '#060608';
  ctx.fillRect(0, 340, width, 180);

  // الأفاتار الدائري مع إطار الفاصل الأسود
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

  const avatarImg = await loadImage(avatarSource);
  ctx.drawImage(
    avatarImg,
    avatarCenterX - avatarRadius,
    avatarCenterY - avatarRadius,
    avatarRadius * 2,
    avatarRadius * 2
  );
  ctx.restore();

  // شارة عدم الإزعاج الحمراء أسفل يمين الأفاتار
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

function createDmAssetsRow(bannerUrl, avatarUrl) {
  const payload = JSON.stringify({ b: bannerUrl, a: avatarUrl });
  const customId = `dm_ba:${payload}`;

  // Discord customId limit is 100 characters
  if (customId.length > 100) {
    return null;
  }

  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId(customId)
      .setLabel('s')
      .setStyle(ButtonStyle.Secondary)
  );
}

async function downloadAsAttachment(url, filename) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${filename}: ${res.status}`);
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  return new AttachmentBuilder(buffer, { name: filename });
}

const commands = [
  new SlashCommandBuilder()
    .setName('post-profile')
    .setDescription('Combine a banner and avatar into a profile card and send to a channel')
    .addChannelOption((option) =>
      option
        .setName('channel')
        .setDescription('Target text channel')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true)
    )
    .addAttachmentOption((option) =>
      option
        .setName('banner_file')
        .setDescription('Upload banner image file')
        .setRequired(false)
    )
    .addAttachmentOption((option) =>
      option
        .setName('avatar_file')
        .setDescription('Upload avatar image file')
        .setRequired(false)
    )
    .addStringOption((option) =>
      option
        .setName('banner_url')
        .setDescription('Or paste direct banner image URL')
        .setRequired(false)
    )
    .addStringOption((option) =>
      option
        .setName('avatar_url')
        .setDescription('Or paste direct avatar image URL')
        .setRequired(false)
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
    console.log('Slash command /post-profile registered.');
  } catch (error) {
    console.error('Failed to register command:', error);
  }
});

client.on('interactionCreate', async (interaction) => {
  if (interaction.isButton() && interaction.customId.startsWith('dm_ba:')) {
    await interaction.deferReply({ ephemeral: true });

    try {
      const raw = interaction.customId.slice('dm_ba:'.length);
      const parsed = JSON.parse(raw);

      if (!parsed.b || !parsed.a) {
        await interaction.editReply('Missing banner or avatar data.');
        return;
      }

      const [bannerFile, avatarFile] = await Promise.all([
        downloadAsAttachment(parsed.b, 'banner.png'),
        downloadAsAttachment(parsed.a, 'avatar.png')
      ]);

      await interaction.user.send({
        files: [bannerFile, avatarFile]
      });

      await interaction.editReply('Sent banner and avatar to your DMs.');
    } catch (error) {
      console.error('DM button error:', error);
      await interaction.editReply('Could not send images to your DMs. Make sure DMs are open.');
    }
    return;
  }

  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName !== 'post-profile') return;

  const targetChannel = interaction.options.getChannel('channel', true);
  const bannerFile = interaction.options.getAttachment('banner_file');
  const avatarFile = interaction.options.getAttachment('avatar_file');
  const bannerUrl = interaction.options.getString('banner_url');
  const avatarUrl = interaction.options.getString('avatar_url');

  const bannerSource = bannerFile?.url || bannerUrl;
  const avatarSource = avatarFile?.url || avatarUrl;

  if (!bannerSource || !avatarSource) {
    await interaction.reply({
      content: 'Provide both a banner and an avatar (via file upload or direct image URL).',
      ephemeral: true
    });
    return;
  }

  await interaction.deferReply({ ephemeral: true });

  try {
    const buffer = await buildProfileCard(bannerSource, avatarSource);
    const attachment = new AttachmentBuilder(buffer, { name: 'profile-card.png' });
    const buttonRow = createDmAssetsRow(bannerSource, avatarSource);

    await targetChannel.send({
      files: [attachment],
      components: buttonRow ? [buttonRow] : []
    });

    await interaction.editReply(`Sent to <#${targetChannel.id}>.`);
  } catch (error) {
    console.error('Failed to generate or send card:', error);
    await interaction.editReply('Could not load one of the images. Check the file or direct URL.');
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
