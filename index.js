const {
  Client,
  GatewayIntentBits,
  SlashCommandBuilder,
  REST,
  Routes,
  AttachmentBuilder,
  ChannelType
} = require('discord.js');
const { createCanvas, loadImage } = require('canvas');

const token = process.env.TOKEN;

if (!token) {
  console.error('Missing TOKEN environment variable.');
  process.exit(1);
}

// حط هنا الصور اللي تبي تختار منها في الأمر الثاني (/send-img)
const imagesList = [
  {
    name: 'صورة 1',
    url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop'
  },
  {
    name: 'صورة 2',
    url: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=800&auto=format&fit=crop'
  },
  {
    name: 'صورة 3',
    url: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=800&auto=format&fit=crop'
  },
  {
    name: 'صورة 4',
    url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800&auto=format&fit=crop'
  }
];

const imageChoices = imagesList.slice(0, 25).map((img, index) => ({
  name: img.name,
  value: String(index)
}));

async function buildProfileCard(bannerSource, avatarSource) {
  const width = 900;
  const height = 520;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  // Base dark background
  ctx.fillStyle = '#060608';
  ctx.fillRect(0, 0, width, height);

  // Top banner
  const bannerImg = await loadImage(bannerSource);
  ctx.drawImage(bannerImg, 0, 0, width, 340);

  // Lower profile section
  ctx.fillStyle = '#060608';
  ctx.fillRect(0, 340, width, 180);

  // Circular avatar with border ring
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
    .setName('send-img')
    .setDescription('Choose an image from the list and send it alone to a channel')
    .addChannelOption((option) =>
      option
        .setName('channel')
        .setDescription('Target text channel')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true)
    )
    .addStringOption((option) => {
      option
        .setName('image')
        .setDescription('Pick the image you want')
        .setRequired(true);

      if (imageChoices.length > 0) {
        option.addChoices(...imageChoices);
      }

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
    console.log('Slash commands /post-profile and /send-img registered.');
  } catch (error) {
    console.error('Failed to register commands:', error);
  }
});

client.on('interactionCreate', async (interaction) => {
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

  if (interaction.commandName === 'send-img') {
    const targetChannel = interaction.options.getChannel('channel', true);
    const selectedIndex = Number(interaction.options.getString('image', true));
    const selectedImage = imagesList[selectedIndex];

    if (!selectedImage) {
      await interaction.reply({
        content: 'Selected image was not found.',
        ephemeral: true
      });
      return;
    }

    await interaction.deferReply({ ephemeral: true });

    try {
      const res = await fetch(selectedImage.url);
      if (!res.ok) {
        await interaction.editReply('Failed to download the image.');
        return;
      }

      const buffer = Buffer.from(await res.arrayBuffer());
      const file = new AttachmentBuilder(buffer, { name: `image-${selectedIndex + 1}.png` });

      await targetChannel.send({ files: [file] });
      await interaction.editReply(`Sent "${selectedImage.name}" to <#${targetChannel.id}>.`);
    } catch (error) {
      console.error('Send error:', error);
      await interaction.editReply('Error sending the image.');
    }
  }
});

client.login(token).catch((error) => {
  console.error('Login failed:', error);
  process.exit(1);
});
