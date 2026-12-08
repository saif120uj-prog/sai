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

// Add up to 25 banner choices here
const BANNERS = [
  {
    name: 'Banner 1',
    url: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=1000&auto=format&fit=crop'
  },
  {
    name: 'Banner 2',
    url: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=1000&auto=format&fit=crop'
  }
];

// Add up to 25 avatar choices here
const AVATARS = [
  {
    name: 'Avatar 1',
    url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=600&auto=format&fit=crop'
  },
  {
    name: 'Avatar 2',
    url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=600&auto=format&fit=crop'
  }
];

function toChoices(list) {
  return list.slice(0, 25).map((item, idx) => ({
    name: item.name,
    value: String(idx)
  }));
}

async function buildProfileCard(bannerUrl, avatarUrl) {
  const width = 900;
  const height = 520;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  // Dark base background
  ctx.fillStyle = '#060608';
  ctx.fillRect(0, 0, width, height);

  // Top banner
  const bannerImg = await loadImage(bannerUrl);
  ctx.drawImage(bannerImg, 0, 0, width, 340);

  // Lower dark section
  ctx.fillStyle = '#060608';
  ctx.fillRect(0, 340, width, 180);

  // Circular avatar with dark border ring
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

  // Do-not-disturb red badge on bottom-right of avatar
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
    .setDescription('Pick banner and avatar from lists and post card to a channel')
    .addChannelOption((option) =>
      option
        .setName('channel')
        .setDescription('Target text channel')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true)
    )
    .addStringOption((option) => {
      option
        .setName('banner')
        .setDescription('Choose banner from list')
        .setRequired(true);
      const choices = toChoices(BANNERS);
      if (choices.length > 0) option.addChoices(...choices);
      return option;
    })
    .addStringOption((option) => {
      option
        .setName('avatar')
        .setDescription('Choose avatar from list')
        .setRequired(true);
      const choices = toChoices(AVATARS);
      if (choices.length > 0) option.addChoices(...choices);
      return option;
    })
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
  if (interaction.isButton() && interaction.customId.startsWith('send_dm:')) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });

    try {
      const parts = interaction.customId.split(':');
      const bIdx = Number(parts[1]);
      const aIdx = Number(parts[2]);

      const bannerItem = BANNERS[bIdx];
      const avatarItem = AVATARS[aIdx];

      if (!bannerItem || !avatarItem) {
        await interaction.editReply({ content: 'Image selection was not found.' });
        return;
      }

      const [bannerFile, avatarFile] = await Promise.all([
        fetchImageAttachment(bannerItem.url, 'banner.png'),
        fetchImageAttachment(avatarItem.url, 'avatar.png')
      ]);

      await interaction.user.send({ files: [bannerFile] });
      await interaction.user.send({ files: [avatarFile] });

      await interaction.editReply({
        content: 'Sent banner and avatar separately to your DMs.'
      });
    } catch (error) {
      console.error('DM send failed:', error);
      await interaction.editReply({
        content: 'Could not send to your DMs. Make sure DMs are open.'
      });
    }
    return;
  }

  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName !== 'setprofile') return;

  const targetChannel = interaction.options.getChannel('channel', true);
  const bIdx = Number(interaction.options.getString('banner', true));
  const aIdx = Number(interaction.options.getString('avatar', true));

  const bannerItem = BANNERS[bIdx];
  const avatarItem = AVATARS[aIdx];

  if (!bannerItem || !avatarItem) {
    await interaction.reply({
      content: 'Selected banner or avatar is missing from the lists.',
      flags: MessageFlags.Ephemeral
    });
    return;
  }

  await interaction.deferReply({ flags: MessageFlags.Ephemeral });

  try {
    const buffer = await buildProfileCard(bannerItem.url, avatarItem.url);
    const cardFile = new AttachmentBuilder(buffer, { name: 'profile-card.png' });

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`send_dm:${bIdx}:${aIdx}`)
        .setLabel('s')
        .setStyle(ButtonStyle.Secondary)
    );

    await targetChannel.send({
      files: [cardFile],
      components: [row]
    });

    await interaction.editReply({ content: `Sent to <#${targetChannel.id}>.` });
  } catch (error) {
    console.error('setprofile error:', error);
    await interaction.editReply({
      content: 'Failed to generate card. Check the image URLs in BANNERS and AVATARS.'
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
