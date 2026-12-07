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

const sampleGridImages = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=600&auto=format&fit=crop'
];

function shuffleArray(list) {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function createSaButtonRow() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('grid_try_again')
      .setLabel('sa')
      .setStyle(ButtonStyle.Secondary)
  );
}

async function buildProfileCard(bannerSource, avatarSource) {
  const width = 900;
  const height = 520;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#060608';
  ctx.fillRect(0, 0, width, height);

  const bannerImg = await loadImage(bannerSource);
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

  const avatarImg = await loadImage(avatarSource);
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

async function buildSixGrid(sources) {
  const cols = 3;
  const rows = 2;
  const cellSize = 320;
  const gap = 8;

  const width = cols * cellSize + (cols + 1) * gap;
  const height = rows * cellSize + (rows + 1) * gap;

  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0b0c10';
  ctx.fillRect(0, 0, width, height);

  const items = sources.slice(0, 6);

  for (let i = 0; i < items.length; i += 1) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = gap + col * (cellSize + gap);
    const y = gap + row * (cellSize + gap);

    try {
      const img = await loadImage(items[i]);
      ctx.drawImage(img, x, y, cellSize, cellSize);
    } catch {
      ctx.fillStyle = '#1e1f22';
      ctx.fillRect(x, y, cellSize, cellSize);
    }
  }

  return canvas.toBuffer('image/png');
}

const commands = [
  new SlashCommandBuilder()
    .setName('post-profile')
    .setDescription('Combine a banner and avatar and post to a selected channel')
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
    .toJSON(),

  new SlashCommandBuilder()
    .setName('avatar-grid')
    .setDescription('Post a 3x2 grid of avatars to a selected channel')
    .addChannelOption((option) =>
      option
        .setName('channel')
        .setDescription('Target text channel')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true)
    )
    .addAttachmentOption((option) =>
      option.setName('img1').setDescription('Image 1').setRequired(false)
    )
    .addAttachmentOption((option) =>
      option.setName('img2').setDescription('Image 2').setRequired(false)
    )
    .addAttachmentOption((option) =>
      option.setName('img3').setDescription('Image 3').setRequired(false)
    )
    .addAttachmentOption((option) =>
      option.setName('img4').setDescription('Image 4').setRequired(false)
    )
    .addAttachmentOption((option) =>
      option.setName('img5').setDescription('Image 5').setRequired(false)
    )
    .addAttachmentOption((option) =>
      option.setName('img6').setDescription('Image 6').setRequired(false)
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
    console.log('Slash commands registered successfully.');
  } catch (error) {
    console.error('Failed to register commands:', error);
  }
});

client.on('interactionCreate', async (interaction) => {
  if (interaction.isButton() && interaction.customId === 'grid_try_again') {
    await interaction.deferReply();
    const shuffled = shuffleArray(sampleGridImages);
    const buffer = await buildSixGrid(shuffled);
    const attachment = new AttachmentBuilder(buffer, { name: 'avatar-grid.png' });

    await interaction.editReply({
      files: [attachment],
      components: [createSaButtonRow()]
    });
    return;
  }

  if (!interaction.isChatInputCommand()) return;

  if (interaction.commandName === 'post-profile') {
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

      await targetChannel.send({ files: [attachment] });
      await interaction.editReply(`Sent to <#${targetChannel.id}>.`);
    } catch (error) {
      console.error('Failed to generate or send card:', error);
      await interaction.editReply('Could not load one of the images. Check the file or direct URL.');
    }
    return;
  }

  if (interaction.commandName === 'avatar-grid') {
    const targetChannel = interaction.options.getChannel('channel', true);
    const uploaded = [
      interaction.options.getAttachment('img1')?.url,
      interaction.options.getAttachment('img2')?.url,
      interaction.options.getAttachment('img3')?.url,
      interaction.options.getAttachment('img4')?.url,
      interaction.options.getAttachment('img5')?.url,
      interaction.options.getAttachment('img6')?.url
    ].filter(Boolean);

    const combined = [...uploaded, ...shuffleArray(sampleGridImages)].slice(0, 6);

    await interaction.deferReply({ ephemeral: true });

    try {
      const buffer = await buildSixGrid(combined);
      const attachment = new AttachmentBuilder(buffer, { name: 'avatar-grid.png' });

      await targetChannel.send({
        files: [attachment],
        components: [createSaButtonRow()]
      });
      await interaction.editReply(`Grid sent to <#${targetChannel.id}>.`);
    } catch (error) {
      console.error('Failed to build grid:', error);
      await interaction.editReply('Could not build the grid right now.');
    }
  }
});

client.login(token).catch((error) => {
  console.error('Failed to login:', error);
  process.exit(1);
});
