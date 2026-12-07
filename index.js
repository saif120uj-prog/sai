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

const pinterestPool = {
  avatar: [
    'https://i.pinimg.com/originals/8e/6d/ee/8e6deec8ec242d1a87485568dad78f0f.png',
    'https://i.pinimg.com/originals/3f/4b/9b/3f4b9b5d2f18a8f46d8c18b37a0b8c9a.jpg'
  ],
  banner: [
    'https://i.pinimg.com/originals/2b/7a/8c/2b7a8c54f9e24c1b8a3f9d4c7e2a1b6f.jpg',
    'https://i.pinimg.com/originals/9c/4e/1d/9c4e1d8a7b3f4e2c9a6d5f8b1e3c7a2d.jpg'
  ]
};

function pickMedia(type) {
  const list = pinterestPool[type] || pinterestPool.avatar;
  return list[Math.floor(Math.random() * list.length)];
}

const commands = [
  new SlashCommandBuilder()
    .setName('pinterest')
    .setDescription('Get an avatar or banner from Pinterest')
    .addStringOption((option) =>
      option
        .setName('type')
        .setDescription('Choose avatar or banner')
        .setRequired(true)
        .addChoices(
          { name: 'Avatar', value: 'avatar' },
          { name: 'Banner', value: 'banner' }
        )
    )
    .addStringOption((option) =>
      option
        .setName('query')
        .setDescription('Style or topic')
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
    console.log('Slash command /pinterest registered.');
  } catch (error) {
    console.error('Failed to register commands:', error);
  }
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName !== 'pinterest') return;

  const type = interaction.options.getString('type') || 'avatar';
  const query = interaction.options.getString('query') || type;
  const imageUrl = pickMedia(type);

  const embed = new EmbedBuilder()
    .setColor(type === 'avatar' ? 0x5865f2 : 0xe67e22)
    .setTitle(`Pinterest ${type === 'avatar' ? 'Avatar' : 'Banner'}`)
    .setDescription(`Style: **${query}**`)
    .setImage(imageUrl)
    .setFooter({ text: `Requested by ${interaction.user.username}` })
    .setTimestamp();

  await interaction.reply({ embeds: [embed] });
});

client.login(token).catch((error) => {
  console.error('Failed to login:', error);
  process.exit(1);
});
