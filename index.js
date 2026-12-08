
const {
  Client,
  GatewayIntentBits,
  SlashCommandBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder
} = require("discord.js");

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const profiles = new Map();

client.once("ready", async () => {
  console.log(`Online: ${client.user.tag}`);

  const command = new SlashCommandBuilder()
    .setName("profile")
    .setDescription("Post banner and avatar")
    .addAttachmentOption(o =>
      o.setName("banner")
        .setDescription("Choose banner")
        .setRequired(true))
    .addAttachmentOption(o =>
      o.setName("avatar")
        .setDescription("Choose avatar")
        .setRequired(true))
    .addStringOption(o =>
      o.setName("letter")
        .setDescription("Button letter")
        .setRequired(true)
        .setMaxLength(20));

  await client.application.commands.create(command);
  console.log("Profile command registered!");
});

client.on("interactionCreate", async interaction => {

  if (interaction.isChatInputCommand() &&
      interaction.commandName === "profile") {

    await interaction.deferReply({ ephemeral: true });

    const banner = interaction.options.getAttachment("banner");
    const avatar = interaction.options.getAttachment("avatar");
    const letter = interaction.options.getString("letter");

    if (!banner.contentType?.startsWith("image/") ||
        !avatar.contentType?.startsWith("image/")) {
      return interaction.editReply("Images only!");
    }

    const id = interaction.id;

    profiles.set(id, {
      banner: banner.url,
      avatar: avatar.url
    });

    const button = new ButtonBuilder()
      .setCustomId(`profile_${id}`)
      .setLabel(letter)
      .setStyle(ButtonStyle.Secondary);

    await interaction.channel.send({
      files: [banner.url]
    });

    await interaction.channel.send({
      files: [avatar.url],
      components: [
        new ActionRowBuilder().addComponents(button)
      ]
    });

    await interaction.editReply("Profile posted!");
  }

  if (interaction.isButton() &&
      interaction.customId.startsWith("profile_")) {

    await interaction.deferReply({ ephemeral: true });

    const id = interaction.customId.slice(8);
    const data = profiles.get(id);

    if (!data) {
      return interaction.editReply("Profile unavailable!");
    }

    try {
      const dm = await interaction.user.createDM();

      await dm.send({ files: [data.banner] });
      await dm.send({ files: [data.avatar] });

      await interaction.editReply("Check your DMs!");
    } catch (error) {
      await interaction.editReply("Enable DMs and try again!");
    }
  }
});

const token = process.env.TOKEN || process.env.DISCORD_TOKEN;

if (!token) {
  throw new Error("Bot token environment variable is missing!");
}

client.login(token);
