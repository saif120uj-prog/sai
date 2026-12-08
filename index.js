
const {
  Client,
  GatewayIntentBits,
  SlashCommandBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
  ChannelType
} = require("discord.js");

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const profiles = new Map();

// Register command
client.once("ready", async () => {
  console.log(`Bot online: ${client.user.tag}`);

  const command = new SlashCommandBuilder()
    .setName("profile")
    .setDescription("Post banner and avatar")
    .addAttachmentOption(option =>
      option.setName("banner")
        .setDescription("Choose banner image")
        .setRequired(true))
    .addAttachmentOption(option =>
      option.setName("avatar")
        .setDescription("Choose avatar image")
        .setRequired(true))
    .addChannelOption(option =>
      option.setName("channel")
        .setDescription("Choose channel")
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true));

  const commands = await client.application.commands.fetch();
  const existing = commands.find(c => c.name === "profile");

  if (existing) {
    await client.application.commands.edit(existing.id, command);
  } else {
    await client.application.commands.create(command);
  }

  console.log("Profile command registered!");
});

// Interactions
client.on("interactionCreate", async interaction => {

  if (interaction.isChatInputCommand() &&
      interaction.commandName === "profile") {

    await interaction.deferReply({ ephemeral: true });

    try {
      const banner = interaction.options.getAttachment("banner");
      const avatar = interaction.options.getAttachment("avatar");
      const channel = interaction.options.getChannel("channel");

      if (!banner.contentType?.startsWith("image/") ||
          !avatar.contentType?.startsWith("image/")) {
        return interaction.editReply("Images only!");
      }

      const [bannerResponse, avatarResponse] = await Promise.all([
        fetch(banner.url),
        fetch(avatar.url)
      ]);

      if (!bannerResponse.ok || !avatarResponse.ok) {
        throw new Error("Image download failed");
      }

      const bannerBuffer = Buffer.from(
        await bannerResponse.arrayBuffer()
      );

      const avatarBuffer = Buffer.from(
        await avatarResponse.arrayBuffer()
      );

      if (bannerBuffer.length > 10 * 1024 * 1024 ||
          avatarBuffer.length > 10 * 1024 * 1024) {
        return interaction.editReply("Images must be under 10 MB each.");
      }

      const id = interaction.id;

      profiles.set(id, {
        banner: bannerBuffer,
        avatar: avatarBuffer
      });

      const button = new ButtonBuilder()
        .setCustomId(`profile_${id}`)
        .setLabel("S")
        .setStyle(ButtonStyle.Secondary);

      const row = new ActionRowBuilder()
        .addComponents(button);

      // Banner image
      await channel.send({
        files: [{
          attachment: bannerBuffer,
          name: "banner.png"
        }],
        components: [row]
      });

      // Avatar image
      await channel.send({
        files: [{
          attachment: avatarBuffer,
          name: "avatar.png"
        }],
        components: [row]
      });

      await interaction.editReply("Images posted successfully!");

    } catch (error) {
      console.error(error);
      await interaction.editReply("Failed to post images.");
    }
  }

  // S button
  if (interaction.isButton() &&
      interaction.customId.startsWith("profile_")) {

    await interaction.deferReply({ ephemeral: true });

    const id = interaction.customId.slice(8);
    const data = profiles.get(id);

    if (!data) {
      return interaction.editReply("Profile unavailable. Please post again.");
    }

    try {
      const dm = await interaction.user.createDM();

      await dm.send({
        files: [{
          attachment: data.banner,
          name: "banner.png"
        }]
      });

      await dm.send({
        files: [{
          attachment: data.avatar,
          name: "avatar.png"
        }]
      });

      await interaction.editReply("Both images sent to your DMs!");

    } catch (error) {
      console.error(error);
      await interaction.editReply("I couldn't send you a DM.");
    }
  }
});

// Login using Railway environment variable
const token = process.env.TOKEN || process.env.DISCORD_TOKEN;

if (!token) {
  throw new Error("Missing TOKEN or DISCORD_TOKEN in Railway Variables");
}

client.login(token);
