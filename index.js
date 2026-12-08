
const {
  Client,
  GatewayIntentBits,
  SlashCommandBuilder,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
  ChannelType
} = require("discord.js");

const sharp = require("sharp");

// Bot connection
const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

// Temporary image storage
const profiles = new Map();

// Register command
client.once("ready", async () => {
  console.log(`Online: ${client.user.tag}`);

  const command = new SlashCommandBuilder()
    .setName("profile")
    .setDescription("Create a combined profile image")

    .addAttachmentOption(option =>
      option
        .setName("banner")
        .setDescription("Choose banner image")
        .setRequired(true)
    )

    .addAttachmentOption(option =>
      option
        .setName("avatar")
        .setDescription("Choose avatar image")
        .setRequired(true)
    )

    .addChannelOption(option =>
      option
        .setName("channel")
        .setDescription("Choose posting channel")
        .addChannelTypes(ChannelType.GuildText)
        .setRequired(true)
    );

  try {
    const commands = await client.application.commands.fetch();

    const oldCommand = commands.find(
      cmd => cmd.name === "profile"
    );

    if (oldCommand) {
      await client.application.commands.edit(
        oldCommand.id,
        command.toJSON()
      );
    } else {
      await client.application.commands.create(
        command.toJSON()
      );
    }

    console.log("Profile command registered!");
  } catch (error) {
    console.error("Command registration error:", error);
  }
});

// Interaction handler
client.on("interactionCreate", async interaction => {

  // PROFILE COMMAND
  if (
    interaction.isChatInputCommand() &&
    interaction.commandName === "profile"
  ) {
    await interaction.deferReply({ ephemeral: true });

    try {
      const banner = interaction.options.getAttachment("banner");
      const avatar = interaction.options.getAttachment("avatar");
      const channel = interaction.options.getChannel("channel");

      // Validate images
      if (
        !banner.contentType?.startsWith("image/") ||
        !avatar.contentType?.startsWith("image/")
      ) {
        return interaction.editReply("Please upload image files only!");
      }

      if (!channel || !channel.isSendable()) {
        return interaction.editReply("Invalid channel!");
      }

      // Download images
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

      // File size limit
      if (
        bannerBuffer.length > 10 * 1024 * 1024 ||
        avatarBuffer.length > 10 * 1024 * 1024
      ) {
        return interaction.editReply(
          "Each image must be under 10 MB!"
        );
      }

      // Read banner dimensions
      const metadata = await sharp(bannerBuffer).metadata();

      const width = metadata.width;
      const height = metadata.height;

      if (!width || !height) {
        throw new Error("Invalid banner dimensions");
      }

      // Avatar size
      const size = Math.round(
        Math.min(width * 0.34, height * 0.5)
      );

      // Circular avatar mask
      const mask = Buffer.from(`
        <svg width="${size}" height="${size}">
          <circle
            cx="${size / 2}"
            cy="${size / 2}"
            r="${size / 2}"
            fill="white"
          />
        </svg>
      `);

      // Make avatar circular
      const circularAvatar = await sharp(avatarBuffer)
        .resize(size, size, { fit: "cover" })
        .composite([
          {
            input: mask,
            blend: "dest-in"
          }
        ])
        .png()
        .toBuffer();

      // Avatar position on banner
      const left = Math.round(width * 0.06);
      const top = Math.min(
        Math.round(height * 0.39),
        height - size
      );

      // Combine both images
      const combinedImage = await sharp(bannerBuffer)
        .composite([
          {
            input: circularAvatar,
            left,
            top
          }
        ])
        .png()
        .toBuffer();

      // Save original images for DM
      const id = interaction.id;

      profiles.set(id, {
        banner: bannerBuffer,
        avatar: avatarBuffer
      });

      // S button
      const button = new ButtonBuilder()
        .setCustomId(`profile_${id}`)
        .setLabel("S")
        .setStyle(ButtonStyle.Secondary);

      const row = new ActionRowBuilder()
        .addComponents(button);

      // Send ONE combined image
      await channel.send({
        files: [
          {
            attachment: combinedImage,
            name: "profile.png"
          }
        ],
        components: [row]
      });

      await interaction.editReply(
        "Profile image posted successfully!"
      );

    } catch (error) {
      console.error(error);

      await interaction.editReply(
        "Failed to create profile. Check the images and bot permissions."
      );
    }
  }

  // BUTTON S
  if (
    interaction.isButton() &&
    interaction.customId.startsWith("profile_")
  ) {
    await interaction.deferReply({ ephemeral: true });

    const id = interaction.customId.slice(8);
    const data = profiles.get(id);

    if (!data) {
      return interaction.editReply(
        "Images unavailable. Please post the profile again."
      );
    }

    try {
      const dm = await interaction.user.createDM();

      // Send banner separately
      await dm.send({
        files: [
          {
            attachment: data.banner,
            name: "banner.png"
          }
        ]
      });

      // Send avatar separately
      await dm.send({
        files: [
          {
            attachment: data.avatar,
            name: "avatar.png"
          }
        ]
      });

      await interaction.editReply(
        "Both images have been sent to your DMs!"
      );

    } catch (error) {
      console.error(error);

      await interaction.editReply(
        "I couldn't send the images. Please enable DMs."
      );
    }
  }
});

// Login
const token =
  process.env.TOKEN ||
  process.env.DISCORD_TOKEN;

if (!token) {
  throw new Error("Missing bot token in Railway Variables!");
}

client.login(token);
