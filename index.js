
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
const sendImagesCommand = require("./sendimages.js");

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

const profiles = new Map();

// Register commands
client.once("ready", async () => {
  console.log(`Bot Online: ${client.user.tag}`);

  try {
    const profileCommand = new SlashCommandBuilder()
      .setName("profile")
      .setDescription("Create a profile design")
      .addAttachmentOption(option =>
        option.setName("banner")
          .setDescription("Choose banner")
          .setRequired(true)
      )
      .addAttachmentOption(option =>
        option.setName("avatar")
          .setDescription("Choose avatar")
          .setRequired(true)
      )
      .addChannelOption(option =>
        option.setName("channel")
          .setDescription("Choose channel")
          .addChannelTypes(ChannelType.GuildText)
          .setRequired(true)
      );

    const commands = [
      profileCommand.toJSON(),
      sendImagesCommand.data.toJSON()
    ];

    await client.application.commands.set(commands);

    console.log("All commands registered!");
  } catch (error) {
    console.error("Command Error:", error);
  }
});

// Handle interactions
client.on("interactionCreate", async interaction => {

  // SEND IMAGES COMMAND
  if (
    interaction.isChatInputCommand() &&
    interaction.commandName === "sendimages"
  ) {
    return sendImagesCommand.execute(interaction);
  }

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

      if (
        !banner.contentType?.startsWith("image/") ||
        !avatar.contentType?.startsWith("image/")
      ) {
        return interaction.editReply("Images only!");
      }

      if (!channel || !channel.isSendable()) {
        return interaction.editReply("Invalid channel!");
      }

      const [bannerRes, avatarRes] = await Promise.all([
        fetch(banner.url),
        fetch(avatar.url)
      ]);

      if (!bannerRes.ok || !avatarRes.ok) {
        throw new Error("Image download failed");
      }

      const bannerBuffer = Buffer.from(
        await bannerRes.arrayBuffer()
      );

      const avatarBuffer = Buffer.from(
        await avatarRes.arrayBuffer()
      );

      if (
        bannerBuffer.length > 10 * 1024 * 1024 ||
        avatarBuffer.length > 10 * 1024 * 1024
      ) {
        return interaction.editReply(
          "Images must be under 10 MB!"
        );
      }

      const metadata = await sharp(bannerBuffer).metadata();
      const width = metadata.width;
      const height = metadata.height;

      if (!width || !height) {
        throw new Error("Invalid image dimensions");
      }

      const size = Math.round(
        Math.min(width * 0.34, height * 0.5)
      );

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

      const badgeSize = Math.round(size * 0.25);

      const redBadge = Buffer.from(`
        <svg width="${badgeSize}" height="${badgeSize}">
          <circle
            cx="${badgeSize / 2}"
            cy="${badgeSize / 2}"
            r="${badgeSize / 2 - 1}"
            fill="#f0444f"
            stroke="#000000"
            stroke-width="3"
          />
          <rect
            x="${badgeSize * 0.23}"
            y="${badgeSize * 0.43}"
            width="${badgeSize * 0.54}"
            height="${badgeSize * 0.14}"
            rx="${badgeSize * 0.07}"
            fill="#000000"
          />
        </svg>
      `);

      const left = Math.round(width * 0.06);
      const top = Math.round(height * 0.39);

      const badgeLeft = Math.min(
        left + size - Math.round(badgeSize * 0.75),
        width - badgeSize
      );

      const badgeTop = Math.min(
        top + size - Math.round(badgeSize * 0.75),
        height - badgeSize
      );

      const combinedImage = await sharp(bannerBuffer)
        .composite([
          {
            input: circularAvatar,
            left,
            top
          },
          {
            input: redBadge,
            left: badgeLeft,
            top: badgeTop
          }
        ])
        .png()
        .toBuffer();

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

      await channel.send({
        files: [{
          attachment: combinedImage,
          name: "profile.png"
        }],
        components: [row]
      });

      await interaction.editReply(
        "Profile posted successfully!"
      );

    } catch (error) {
      console.error("Profile Error:", error);
      await interaction.editReply(
        "Failed to create profile!"
      );
    }
  }

  // S BUTTON
  if (
    interaction.isButton() &&
    interaction.customId.startsWith("profile_")
  ) {
    await interaction.deferReply({ ephemeral: true });

    const id = interaction.customId.slice(8);
    const data = profiles.get(id);

    if (!data) {
      return interaction.editReply(
        "Images unavailable. Please post again!"
      );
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

      await interaction.editReply(
        "Both images sent to your DMs!"
      );

    } catch (error) {
      console.error("DM Error:", error);
      await interaction.editReply(
        "Unable to send images. Check your DM settings!"
      );
    }
  }
});

// Login
const token = process.env.TOKEN || process.env.DISCORD_TOKEN;

if (!token) {
  throw new Error("Missing TOKEN in Railway Variables!");
}

client.login(token);
