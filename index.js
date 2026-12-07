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

// أضف هنا الصور اللي تبيها بالاسم اللي تختاره أنت
const myImages = {
  // مثال: 'p1': 'https://example.com/image1.png',
  // مثال: 'p2': 'https://example.com/image2.png',
};

const commands = [
  new SlashCommandBuilder()
    .setName('profile')
    .setDescription('Send a chosen image directly to a selected channel')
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
        .setDescription('Image key name from myImages')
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
    console.log('Slash command /profile registered.');
  } catch (error) {
    console.error('Failed to register command:', error);
  }
});

client.on('interactionCreate', async (interaction) => {
  if (!interaction.isChatInputCommand()) return;
  if (interaction.commandName !== 'profile') return;

  const targetChannel = interaction.options.getChannel('channel', true);
  const key = interaction.options.getString('image', true).trim();
  const url = myImages[key];

  if (!url) {
    await interaction.reply({
      content: `No image found for "${key}". Add it to myImages in index.js.`,
      ephemeral: true
    });
    return;
  }

  await interaction.deferReply({ ephemeral: true });

  try {
    const res = await fetch(url);
    if (!res.ok) {
      await interaction.editReply('Could not download the image URL.');
      return;
    }

    const buffer = Buffer.from(await res.arrayBuffer());
    const file = new AttachmentBuilder(buffer, { name: `${key}.png` });

    await targetChannel.send({ files: [file] });
    await interaction.editReply(`Sent to <#${targetChannel.id}>.`);
  } catch (error) {
    console.error('Send failed:', error);
    await interaction.editReply('Error sending the image.');
  }
});

process.on('unhandledRejection', (err) => {
  console.error('Unhandled rejection:', err);
});

process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
});

client.login(token).catch((error) => {
  console.error('Login failed:', error);
  process.exit(1);
});
