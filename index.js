const {
  Client,
  GatewayIntentBits,
  SlashCommandBuilder,
  REST,
  Routes,
  EmbedBuilder
} = require('discord.js');

const token = process.env.TOKEN;
const unsplashKey = process.env.UNSPLASH_ACCESS_KEY;

if (!token) {
  console.error('Missing TOKEN environment variable.');
  process.exit(1);
}

async function fetchAutoAvatar(query) {
  const cleanQuery = `${query} avatar`;

  // 1. If UNSPLASH_ACCESS_KEY is set in Railway Variables, use Unsplash first
  if (unsplashKey) {
    const unsplashUrl = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(
      cleanQuery
    )}&per_page=10&orientation=squarish`;

    const res = await fetch(unsplashUrl, {
      headers: { Authorization: `Client-ID ${unsplashKey}` }
    });

    if (res.ok) {
      const data = await res.json();
      const list = Array.isArray(data.results) ? data.results : [];
      if (list.length > 0) {
        const chosen = list[Math.floor(Math.random() * list.length)];
        return chosen.urls?.regular || chosen.urls?.small;
      }
    }
  }

  // 2. Otherwise use Openverse (no API key required)
  const openverseUrl = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(
    cleanQuery
  )}&page_size=10`;

  const response = await fetch(openverseUrl, {
    headers: {
      'User-Agent': 'SaiDiscordBot/1.0'
    }
  });

  if (!response.ok) {
    throw new Error(`Openverse request failed with status ${response.status}`);
  }

  const data = await response.json();
  const results = Array.isArray(data.results) ? data.results : [];

  if (results.length === 0) {
    throw new Error('No images found for this query.');
  }

  const picked = results[Math.floor(Math.random() * results.length)];
  return picked.url || picked.thumbnail;
}

const commands = [
  new SlashCommandBuilder()
    .setName('avatar')
    .setDescription('Search and fetch an avatar automatically by keyword')
    .addStringOption((option) =>
      option
        .setName('query')
        .setDescription('Keyword for avatar (e.g. cat, neon, space)')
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
    console.log('Slash command /avatar registered.');
  } catch (error) {
    console.error('Failed to register command:', error);
  }
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName !== 'avatar') return;

  const query = interaction.options.getString('query');
  await interaction.deferReply();

  try {
    const imageUrl = await fetchAutoAvatar(query);

    const embed = new EmbedBuilder()
      .setColor(0x5865f2)
      .setTitle(`Avatar: ${query}`)
      .setImage(imageUrl)
      .setFooter({ text: `Requested by ${interaction.user.username}` })
      .setTimestamp();

    await interaction.editReply({ embeds: [embed] });
  } catch (error) {
    console.error('Avatar error:', error);
    await interaction.editReply('Could not fetch an avatar right now. Try another word.');
  }
});

client.login(token).catch((error) => {
  console.error('Failed to login:', error);
  process.exit(1);
});
