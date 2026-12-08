const {
  Client,
  GatewayIntentBits,
  SlashCommandBuilder,
  REST,
  Routes,
  AttachmentBuilder,
  ChannelType,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags
} = require('discord.js');
const { createCanvas, loadImage } = require('canvas');

const token = process.env.TOKEN;

if (!token) {
  console.error('Missing TOKEN environment variable.');
  process.exit(1);
}

// حط هنا البنرات اللي تبي تختار منها (حد أقصى 25 في القائمة)
const BANNERS = [
  {
    name: 'بنر 1',
    url: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=1000&auto=format&fit=crop'
  },
  {
    name: 'بنر 2',
    url: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=1000&auto=format&fit=crop'
  }
];

// حط هنا الأفاتارات اللي تبي تختار منها (حد أقصى 25 في القائمة)
const AVATARS = [
  {
    name: 'أفاتار 1',
    url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=600&auto=format&fit=crop'
  },
  {
    name: 'أفاتار 2',
    url: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=600&auto=format&fit=crop'
  }
];

function toChoices(list) {
  return list.slice(0, 25).map((item, idx) => ({
    name: item.name,
    value: String(idx)
  }));
}

async function buildProfileCard(bannerUrl, avatarUrl) {
  const width = 900;
  const height = 520;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  // خلفية سوداء كاملة
  ctx.fillStyle = '#060608';
  ctx.fillRect(0, 0, width, height);

  // البنر
