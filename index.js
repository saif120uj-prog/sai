
const {
  SlashCommandBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
  ChannelType
} = require("discord.js");

const profiles = new Map();

// Register profile command
client.once("ready", async () => {
  const command = new SlashCommandBuilder()
    .setName("profile")
    .setDescription("Post profile images")
    .addAttachmentOption(o =>
      o.setName("banner")
        .setDescription("Choose banner")
        .setRequired(true))
    .addAttachmentOption(o =>
      o.setName("avatar")
        .setDescription("Choose avatar")
        .setRequired(true))
    .addChannelOption(o =>
      o.setName("channel")
        .setDescription("Choose where to post")
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true));

  const commands = await client.application.commands.fetch();
  const old = commands.find(c => c.name === "profile");

  if (old) {
    await client.application.commands.edit(old.id, command);
  } else {
    await client.application.commands.create(command);
  }
});

// Profile interactions
client.on("interactionCreate", async interaction => {

  if (interaction.isChatInputCommand() &&
      interaction.commandName === "profile") {

    await interaction.deferReply({ ephemeral: true });

    const banner = interaction.options.getAttachment("banner");
    const avatar = interaction.options.getAttachment("avatar");
    const channel = interaction.options.getChannel("channel");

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
      .setLabel("S")
      .setStyle(ButtonStyle.Secondary);

    const row = new ActionRowBuilder()
      .addComponents(button);

    await channel.send({
      files: [banner.url],
      components: [row]
    });

    await channel.send({
      files: [avatar.url],
      components: [row]
    });

    await interaction.editReply("Images posted successfully!");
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
    } catch {
      await interaction.editReply("Enable DMs and try again!");
    }
  }
});
