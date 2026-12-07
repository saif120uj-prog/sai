const {
  Client,
  GatewayIntentBits,
  SlashCommandBuilder,
  REST,
  Routes,
  AttachmentBuilder,
  ChannelType
} = require('discord.js');
const { createCanvas, loadImage } = require('canvas');

const token = process.env.TOKEN;

if (!token) {
  console.error('Missing TOKEN environment variable.');
  process.exit(1);
}

// حط هنا روابط صورك برقمها واسمها (كل رقم يرسل صورته فقط بدون خلط)
const imagesList = [
  { num: '1', name: '1', url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=800&auto=format&fit=crop' },
  { num: '2', name: '2', url: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=800&auto=format&fit=crop' },
  { num: '3', name: '3', url: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=800&auto=format&fit=crop' },
  { num: '4', name: '4', url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=800&auto=format&fit=crop' }
];

const imageChoices = imagesList.slice(0, 25).map((img, index) => ({
  name: `${img.num}`,
  value: String(index)
}));

async function buildProfileCard(bannerSource, avatarSource) {
  const width = 900;
  const height = 520;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  // Base dark background
  ctx.fillStyle = '#060608';
  ctx.fillRect(0, 0, width, height);

  // Top banner
  const bannerImg = await loadImage(bannerSource);
  ctx.drawImage(bannerImg, 0, 0, width, 340);

  // Lower profile section
  ctx.fillStyle = '#060608';
  ctx.fillRect(0, 340, width, 180);

  // Circular avatar with border ring
  const avatarRadius = 92;
  const avatarCenterX = 155;
  const avatarCenterY = 335;

  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarCenterX, avatarCenterY, avatarRadius + 8, 0, Math.PI * 2);
  ctx.fillStyle = '#060608';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(avatarCenterX, avatarCenterY, avatarRadius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();

  const avatarImg = await loadImage(avatarSource);
  ctx.drawImage(
    avatarImg,
    avatarCenterX - avatarRadius,
    avatar
