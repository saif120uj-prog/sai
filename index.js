const {
  Client,
  GatewayIntentBits,
  SlashCommandBuilder,
  REST,
  Routes,
  EmbedBuilder
} = require('discord.js');

const token = process.env.TOKEN;

if (!token) {
  console.error('Missing TOKEN environment variable.');
  process.exit(1);
}

const matchingSets = [
  {
    theme: 'Classic Set',
    pairs: [
      ['Sun', 'Moon'],
      ['Lion', 'Tiger'],
      ['Sword', 'Shield'],
      ['Ocean', 'Island']
    ]
  },
  {
    theme: 'Night Set',
    pairs: [
      ['Star', 'Sky'],
      ['Owl', 'Shadow'],
      ['Lantern', 'Midnight'],
      ['Comet', 'Orbit']
    ]
  },
  {
    theme: 'Arena Set',
    pairs: [
      ['Sniper', 'Scope'],
      ['Ghost', 'Whisper'],
      ['Town', 'Tower'],
      ['Crown', 'Throne']
    ]
  }
];

const commands = [
  new SlashCommandBuilder()
    .setName('matching')
    .setDescription('Generate a random matching set for players')
    .addStringOption((option) =>
      option
        .setName('theme')
        .setDescription('Choose a specific theme or leave empty for random')
        .setRequired(false)
        .addChoices(
          { name: 'Classic Set', value: 'Classic Set' },
          { name: 'Night Set', value: 'Night Set' },
          { name: 'Arena Set', value: 'Arena Set' }
        )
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
    console.log('Slash command /matching registered successfully.');
  } catch (error) {
    console.error('Failed to register slash commands:', error);
  }
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName !== 'matching') return;

  const selectedTheme = interaction.options.getString('theme');
  const chosenSet = selectedTheme
    ? matchingSets.find((item) => item.theme === selectedTheme)
    : matchingSets[Math.floor(Math.random() * matchingSets.length)];

  const activeSet = chosenSet || matchingSets[0];
  const formattedPairs = activeSet.pairs
    .map(([left, right], index) => `${index + 1}. **${left}** — **${right}**`)
    .join('\n');

  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(`Matching: ${activeSet.theme}`)
    .setDescription(formattedPairs)
    .setFooter({ text: `Requested by ${interaction.user.username}` })
    .setTimestamp();

  await interaction.reply({ embeds: [embed] });
});

client.login(token).catch((error) => {
  console.error('Failed to login to Discord:', error);
  process.exit(1);
});
