const {
  Client,
  GatewayIntentBits,
  SlashCommandBuilder,
  REST,
  Routes,
  AttachmentBuilder,
  ChannelType
} = require('discord.js');

const token = process.env.TOKEN;

if (!token) {
  console.error('Missing TOKEN environment variable.');
  process.exit(1);
}

// حط هنا الصور اللي تبيها أنت بالأسماء اللي تختارها (كل اسم يمثل صورة محددة بدون خلط)
const myImages = {
  // مثال: 'cars': 'https://example.com/car.jpg',
  // مثال: 'moon': 'https://example.com/moon.png',
};

const commands = [
  new SlashCommandBuilder()
    .setName('avatars')
    .setDescription('Send a specific chosen image alone to a channel')
    .addChannelOption((option) =>
      option
        .setName('channel')
        .setDescription('Target text channel')
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true)
    )
    .addStringOption((option) =>
      option
        .setName('image')
        .setDescription('Exact image name you set in myImages')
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
    console.log('Slash command /avatars registered.');
  } catch (error) {
    console.error('Failed to register command:', error);
  }
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName !== 'avatars') return;

  const targetChannel = interaction.options.getChannel('channel', true);
  const chosenKey = interaction.options.getString('image', true).trim();
  const imageUrl = myImages[chosenKey];

  if (!imageUrl) {
    await interaction.reply({
      content: `Image "${chosenKey}" was not found in myImages.`,
      ephemeral: true
    });
    return;
  }

  await interaction.deferReply({ ephemeral: true });

  try {
    const response = await fetch(imageUrl);
    if (!response.ok) {
      await interaction.editReply('Failed to download that image link.');
      return;
    }

    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const file = new AttachmentBuilder(buffer, { name: `${chosenKey}.png` });

    await targetChannel.send({ files: [file] });
    await interaction.editReply(`Sent "${chosenKey}" to <#${targetChannel.id}>.`);
  } catch (error) {
    console.error('Send error:', error);
    await interaction.editReply('Error sending image.');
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
