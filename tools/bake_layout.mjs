// Where everything sits in public/props/props.webp: [x, y, size] in pixels of a 2048 sheet. Shared by the bake page and tools/bake_props.mjs.
export const SHEET = 2048;
export const LAYOUT = {
  chair_teak: [0, 0, 512], chair_white: [512, 0, 512], box02: [1024, 0, 512], bin: [1536, 0, 512],
  pp01_pot: [0, 512, 512], pp01_leaf: [512, 512, 512], pp02_leaf: [1024, 512, 512], pach_leaf: [1536, 512, 512],
  menu_a: [0, 1024, 512], menu_b: [512, 1024, 512], bag: [1024, 1024, 512], ger_red: [1536, 1024, 512],
  ger_pink: [0, 1536, 512], box01: [512, 1536, 256], clay: [768, 1536, 256], crate: [512, 1792, 256], pp02_pot: [768, 1792, 256],
  pp04: [1024, 1536, 256], frame: [1280, 1536, 256], wine: [1024, 1792, 256], pach_bark: [1280, 1792, 256],
  cloth: [1536, 1536, 256], marble: [1792, 1536, 256], soil: [1536, 1792, 256], iron: [1792, 1792, 256],
};
/** Cells of the leaf sheet, 4 wide and ROWS high, 512 px each. SOLID ones hold bark that repeats, without a clear edge. */
export const ROWS = 6, CELLS = ['flower', 'flower', 'flowerleaf', 'frond', 'frond', 'plane', 'plane', 'nettle', 'nettle', 'orange', 'orangefruit', 'olive', 'olive', 'palm base', 'palm tip', 'fan', 'pine', 'pine', 'cypress', 'cypress', 'palm trunk', 'fan palm trunk', 'dates', 'dead fan'], SOLID = [20, 21];
