const {
  Client,
  GatewayIntentBits,
  SlashCommandBuilder,
  REST,
  Routes,
  AttachmentBuilder
} = require('discord.js');
const { createCanvas, loadImage } = require('canvas');

const token = process.env.TOKEN;

if (!token) {
  console.error('Missing TOKEN environment variable.');
  process.exit(1);
}

const guaranteedBanners = [
  'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1200&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=1200&auto=format&fit=crop'
];

const guaranteedAvatars = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=600&auto=format&fit=crop',
  'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=600&auto=format&fit=crop'
];

function pickRandom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

async function safeLoadImage(url, fallbackList) {
  try {
    return await loadImage(url);
  } catch {
    for (const fallbackUrl of fallbackList) {
      try {
        return await loadImage(fallbackUrl);
      } catch {
        continue;
      }
    }
    throw new Error('All image sources failed');
  }
}

async function findImageUrl(query, fallbackList) {
  try {
    const endpoint = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(
      query
    )}&page_size=8`;
    const res = await fetch(endpoint, {
      headers: { 'User-Agent': 'SaiDiscordBot/1.0' }
    });

    if (res.ok) {
      const data = await res.json();
      const items = Array.isArray(data.results) ? data.results : [];
      const valid = items.filter((i) => typeof i.url === 'string' && i.url.startsWith('http'));
      if (valid.length > 0) {
        return pickRandom(valid).url;
      }
    }
  } catch {
    // Ignore external search error and use guaranteed fallback
  }

  return pickRandom(fallbackList);
}

async function buildProfileCard(bannerUrl, avatarUrl) {
  const width = 900;
  const height = 520;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#060608';
  ctx.fillRect(0, 0, width, height);

  const bannerImg = await safeLoadImage(bannerUrl, guaranteedBanners);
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

  const avatarImg = await safeLoadImage(avatarUrl, guaranteedAvatars);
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

const commands = [
  new SlashCommandBuilder()
    .setName('profile-card')
    .setDescription('Generate a banner + circular avatar card')
    .addStringOption((option) =>
      option
        .setName('query')
        .setDescription('Search word (optional)')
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
    console.log('Slash command /profile-card registered.');
  } catch (err) {
    console.error('Failed to register command:', err);
  }
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName !== 'profile-card') return;

  const query = interaction.options.getString('query') || 'dark';
  await interaction.deferReply();

  const bannerUrl = await findImageUrl(`${query} wallpaper`, guaranteedBanners);
  const avatarUrl = await findImageUrl(`${query} portrait`, guaranteedAvatars);
  const buffer = await buildProfileCard(bannerUrl, avatarUrl);
  const file = new AttachmentBuilder(buffer, { name: 'profile-card.png' });

  await interaction.editReply({ files: [file] });
});

client.login(token).catch((err) => {
  console.error('Login failed:', err);
  process.exit(1);
});
