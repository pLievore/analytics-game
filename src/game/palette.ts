// Cores da pixel art. A ordem das listas segue LOOK_OPTIONS (src/lib/look.ts).

export const OUTLINE = '#1b1433';
export const EYE = '#140b20'; // bem escuro, para aparecer também na pele mais escura
export const MOUTH = '#6b2335';
export const TEETH = '#ffffff';

export interface Tone {
  base: string;
  shade: string;
  light?: string;
}

export const SKINS: (Tone & { blush: string })[] = [
  { base: '#f8dcc8', shade: '#e6b8a0', blush: '#f4a3a3' },
  { base: '#efc39e', shade: '#d49c75', blush: '#ea9088' },
  { base: '#c98d60', shade: '#a96e45', blush: '#d47561' },
  { base: '#91603f', shade: '#72462d', blush: '#a95c4a' },
  { base: '#5f3d29', shade: '#472b1c', blush: '#7f4034' },
];

export const HAIR_COLORS: Tone[] = [
  { base: '#6e4428', shade: '#4f301b', light: '#8f5d38' }, // castanho
  { base: '#2d242b', shade: '#1b151a', light: '#4a3c45' }, // preto
  { base: '#f2d06a', shade: '#c9a33f', light: '#fff1aa' }, // loiro
  { base: '#c85b2c', shade: '#97401c', light: '#e8844f' }, // ruivo
  { base: '#bcbdc8', shade: '#9091a0', light: '#e4e5ee' }, // grisalho
  { base: '#ff7ab8', shade: '#d4558f', light: '#ffb3d8' }, // rosa
  { base: '#4f8ef7', shade: '#3567c4', light: '#93bcff' }, // azul
];

export const SHIRTS: Tone[] = [
  { base: '#00eb5e', shade: '#00a443' }, // verde Pluxee
  { base: '#17ccf9', shade: '#0b96bc' }, // céu
  { base: '#ffdc37', shade: '#d6af18' }, // amarelo
  { base: '#ff7375', shade: '#d6494e' }, // coral
  { base: '#3d3478', shade: '#2b2457' }, // marinho
  { base: '#878dfa', shade: '#6168d6' }, // lilás
  { base: '#d93a3f', shade: '#a6252b' }, // vermelho
  { base: '#f4f4f8', shade: '#c8c9d6' }, // branco
];

export const PANTS: Tone = { base: '#3c4a7c', shade: '#2c3762' };
export const SHOES = '#2b2430';

export const DORIAN = {
  skin: { base: '#f9dfcf', shade: '#e8bda6', blush: '#f2a7a2' },
  hair: { base: '#f3d470', shade: '#cca546', light: '#fff4bd' },
  sweater: { base: '#2f3b74', shade: '#222b58' },
  collar: { base: '#d3e8fb', shade: '#a8c7e6' },
  pants: { base: '#3e3e4e', shade: '#2e2e3b' },
  shoes: '#5c3b25',
};

export const HAT = {
  red: '#d8333f',
  redShade: '#a8222d',
  fur: '#f7f7fb',
  furShade: '#d3d6e2',
  antler: '#8f5d35',
  antlerShade: '#6a4224',
  nose: '#ff3b3b',
  elf: '#1fbf5f',
  elfShade: '#158f47',
  bell: '#ffdc37',
};

// Sala
export const ROOM = {
  bgTop: '#100c2b',
  bgMid: '#151036',
  bgBottom: '#1b1543',
  wallL: '#3b3479',
  wallLStripe: '#433c87',
  wallLLow: '#2f2965',
  wallR: '#2f2965',
  wallRStripe: '#363072',
  wallRLow: '#262055',
  rail: '#7a70c9',
  railR: '#5f56a8',
  rim: '#8d84d8',
  rimR: '#6e65b9',
  cap: '#241f50',
  floorA: '#bb8a5c',
  floorB: '#b07f54',
  floorLine: '#946640',
  floorEdgeL: '#6f4a2c',
  floorEdgeR: '#573a23',
  rug: '#b3263e',
  rugDark: '#8e1d31',
  rugGold: '#f2c94c',
  rugCream: '#f6e7d0',
  windowFrame: '#e9edf6',
  windowShade: '#b8c0d6',
  curtain: '#c42c3c',
  curtainShade: '#931f2d',
  sill: '#cfd5e6',
  posterFrame: '#d4a24c',
  posterFrameShade: '#a87a2c',
  posterPaper: '#f7f1e3',
  treeA: '#1e9e4f',
  treeB: '#177d3e',
  treeC: '#2cc165',
  treeOutline: '#0d4d25',
  trunk: '#6b4226',
  pot: '#c42c3c',
  potShade: '#931f2d',
  gold: '#ffdc37',
  goldShade: '#d6a91a',
};

export const LIGHT_COLORS = ['#ff7375', '#ffdc37', '#17ccf9', '#00eb5e', '#878dfa'];
export const CONFETTI_COLORS = ['#00eb5e', '#17ccf9', '#ffdc37', '#ff7375', '#878dfa', '#ffffff'];
