import process from 'node:process';
import fs from 'node:fs';
import path from 'node:path';
import yargs from 'yargs';
import { createCanvas } from "canvas";
import { pipeline } from "node:stream/promises";

const TAG_BIAS = 5; // Greater number = more tags in posts

enum NAMESPACE {
  PAGES = "page",
  CHAPTERS = "chapter",
  VOLUMES = "volume",
  SERIES = "series",
  CREATORS = "creator",
}

const NAMES = [
  "Alpha",
  "Beta",
  "Gamma",
  "Delta",
  "Epsilon",
  "Zeta",
  "Eta",
  "Theta",
  "Iota",
  "Kappa",
  "Lambda",
  "Mu",
  "Nu",
  "Xi",
  "Omicron",
  "Pi",
  "Rho",
  "Sigma",
  "Tau",
  "Upsilon",
  "Phi",
  "Chi",
  "Psi",
  "Omega",
];

const {
  i: imagesCount,
  p: pagesCount,
  c: chaptersCount,
  v: volumesCount,
  s: seriesCount,
  a: creatorsCount,
  t: tagsCount,
  o: outputDir,
  b: batchSize,
} = await yargs(process.argv.slice(2))
  .alias('i', 'images')
  .describe('i', 'number of regular images to generate')
  .default('i', 100000)
  .alias('p', 'pages')
  .describe('p', 'number of manga pages per chapter')
  .default('p', 10)
  .alias('c', 'chapters')
  .describe('c', 'number of manga chapters per volume')
  .default('c', 10)
  .alias('v', 'volumes')
  .describe('v', 'number of manga volumes per series')
  .default('v', 10)
  .alias('s', 'series')
  .describe('s', 'number of manga series per creator')
  .default('s', 10)
  .alias('a', 'creators')
  .describe('a', 'number of manga creators to use')
  .default('a', 10)
  .alias('t', 'tags')
  .describe('t', 'number of tags to read from tags.txt')
  .default('t', 1000)
  .alias('o', 'output')
  .describe('o', 'output directory')
  .default('o', "output")
  .alias('b', 'batch')
  .describe('b', 'batch size. 0 to disable')
  .default('b', 0)
  .help('help')
  .parse();

let batch = batchSize > 0 ? 1 : null;
let batchFolderCreated = false;
let curBatchSize = 0;

if(fs.existsSync(outputDir)) {
  console.log(`Clearing ${outputDir}`);
  for (const file of await fs.promises.readdir(outputDir)) {
    await fs.promises.rm(path.join(outputDir, file), { recursive: true });
  }
} else {
  console.log(`Creating ${outputDir}`);
  fs.promises.mkdir(outputDir);
}

console.log("Reading tags");
const tags = (await fs.promises.readFile("tags.txt", "utf8"))
  .split("\n")
  .filter(l => l.length > 0)
  .filter(l => Object.values(NAMESPACE).every(namespace => !l.startsWith(namespace)))
  .slice(0, tagsCount);

console.log(`Generating ${imagesCount} images`);
for(let i = 0; i < imagesCount; ++i) {
  process.stdout.clearLine(0);
  process.stdout.cursorTo(0);
  process.stdout.write(`${i + 1}/${imagesCount}...`)
  
  await generateImage({
    name: `Image ${i}`,
    width: 512,
    height: 512,
    h: 0,
    s: 0,
    l: 0.8,
    bh: 0,
    bs: 0,
    bl: 0.5,
  });
}
console.log();

const mangaTotal = pagesCount * chaptersCount * volumesCount * seriesCount * creatorsCount;
let manga = 0;
console.log(`Generating ${mangaTotal} pages`);
for(let a = 0; a < creatorsCount; a++) {
  for(let s = 0; s < seriesCount; s++) {
    for(let v = 0; v < volumesCount; v++) {
      for(let c = 0; c < chaptersCount; c++) {
        for(let p = 0; p < pagesCount; p++) {
          process.stdout.clearLine(0);
          process.stdout.cursorTo(0);
          process.stdout.write(`${manga + 1}/${mangaTotal}...`)
          manga++;
          
          await generateImage({
            name: `a${a} s${s} v${v} c${c} p${p}`,
            width: 512,
            height: 512,
            h: a / creatorsCount,
            s: 0.5 + v / volumesCount / 2,
            l: 0.5 + p / pagesCount / 2,
            bh: s / seriesCount,
            bs: 0.5 + v / volumesCount / 2,
            bl: 0.5 + c / chaptersCount / 2,
            extraTags: [
              `${NAMESPACE.CREATORS}:${getName(a)}`,
              `${NAMESPACE.SERIES}:${getName(s)}`,
              `${NAMESPACE.VOLUMES}:${v + 1}`,
              `${NAMESPACE.CHAPTERS}:${c + 1}`,
              `${NAMESPACE.PAGES}:${p + 1}`,
            ],
          })
        }
      }
    }
  }
}
console.log();

function getName(ord: number) {
  if(ord < 0 || !Number.isInteger(ord)) throw new Error(`Bad ord ${ord}`);
  
  let res = "";
  while(true) {
    if(res.length > 0) res += "_";
    res += NAMES[ord % NAMES.length].toLowerCase();
    ord = Math.floor(ord / NAMES.length);
    
    if(ord <= 0) break;
  }
  return res;
}

interface GenerateImageOptions {
  name: string;
  width: number,
  height: number,
  h: number;
  s: number;
  l: number;
  bh: number;
  bs: number;
  bl: number;
  extraTags?: string[];
}

async function generateImage({ name, width, height, h, s, l, bh, bs, bl, extraTags = [] }: GenerateImageOptions) {
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  
  const postTags = [];
  for(let i = 0; i < tags.length; ++i) {
    if(Math.random() < 1 / (1.5 + i / TAG_BIAS)) postTags.push(tags[i]);
  }
  
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, `hsl(${h * 360}, ${s * 100}%, ${l * 100 + 30}%)`);
  grad.addColorStop(1, `hsl(${h * 360}, ${s * 100}%, ${l * 100}%)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  
  ctx.strokeStyle = `hsla(${bh * 360}, ${bs * 100}%, ${bl * 100}%, 0.75)`;
  ctx.lineWidth = height * 0.05;
  ctx.strokeRect(width * 0.05, height * 0.05, width * 0.9, height * 0.9);
  
  ctx.fillStyle = "rgb(0, 0, 0)";
  if(postTags.length > 0) {
    const lineHeight = (height * 0.8) / Math.max(postTags.length, 10);
    ctx.font = `${lineHeight / 1.3}px monospace`;
    ctx.fillText(postTags.join("\n"), width * 0.1, lineHeight + height * 0.1);
  }
  
  if(extraTags.length > 0) {
    const lineHeight = (height * 0.8) / Math.max(extraTags.length, 10);
    ctx.font = `${lineHeight / 1.3}px monospace`;
    ctx.fillText(extraTags.join("\n"), width * 0.55, lineHeight + height * 0.1);
  }
  
  let outputPath = outputDir;
  if(batch) {
    outputPath = path.join(outputPath, batch.toString().padStart(3, "0"));
    if(!batchFolderCreated) await fs.promises.mkdir(outputPath);
    batchFolderCreated = true;
  }
  outputPath = path.join(outputPath, name + ".jpg");
  
  await pipeline(
    canvas.createJPEGStream(),
    fs.createWriteStream(outputPath),
  )
  
  await fs.promises.writeFile(outputPath + ".txt", [...extraTags, ...postTags].join("\n"));
  
  curBatchSize += 1;
  if(batchSize && curBatchSize >= batchSize) {
    curBatchSize = 0;
    batchFolderCreated = false;
    batch++;
  }
}
