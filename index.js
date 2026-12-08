
const {
  SlashCommandBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder
} = require("discord.js");

const profiles = new Map();

// Register /profile
client.once("ready", async () => {
  const command = new SlashCommandBuilder()
    .setName("profile")
    .setDescription("Send banner and avatar to DMs")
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
        .setDescription("Button text")
        .setRequired(true)
        .setMaxLength(20));

  const commands = await client.application.commands.fetch();
  const existing = commands.find(c => c.name === "profile");

  if (existing) {
    await client.application.commands.edit(existing.id, command);
  } else {
    await client.application.commands.create(command);
  }

  console.log("Profile command ready!");
});

// Handle command and button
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

    await interaction.editReply("Images posted!");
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
