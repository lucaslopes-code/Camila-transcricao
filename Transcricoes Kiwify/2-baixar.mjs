// Extrai o audio (mp3 16kHz mono) de cada aula listada em aulas.json, direto da URL do CloudFront.
// Uso: node 2-baixar.mjs
import { readFileSync, existsSync, statSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";

const FF = "C:\\Users\\Lucas\\AppData\\Local\\Microsoft\\WinGet\\Packages\\yt-dlp.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\\ffmpeg-N-124279-g0f6ba39122-win64-gpl\\bin\\ffmpeg.exe";
mkdirSync(`${process.cwd()}\\audio`, { recursive: true });

const aulas = JSON.parse(readFileSync(new URL("./aulas.json", import.meta.url), "utf8"));

const ILLEGAL = /[<>:"/\\|?*]/g;
function sanitize(s) {
  return s.replace(ILLEGAL, "").replace(/\s+/g, " ").trim().slice(0, 80);
}

let ok = 0, skip = 0, fail = 0;
const fails = [];
for (const a of aulas) {
  const nn = String(a.n).padStart(2, "0");
  const name = `${nn} - ${sanitize(a.titulo)}.mp3`;
  const outFs = `${process.cwd()}\\audio\\${name}`;
  if (existsSync(outFs) && statSync(outFs).size > 1024) {
    console.log(`[${nn}] ja existe, pulando`);
    skip++; continue;
  }
  if (!a.download_link) { console.log(`[${nn}] SEM LINK`); fail++; fails.push(a.n); continue; }
  const args = ["-y", "-nostdin", "-reconnect", "1", "-reconnect_streamed", "1",
    "-reconnect_delay_max", "5", "-i", a.download_link,
    "-vn", "-ac", "1", "-ar", "16000", "-c:a", "libmp3lame", "-q:a", "4", outFs];
  const r = spawnSync(FF, args, { stdio: ["ignore", "ignore", "ignore"] });
  if (r.status === 0 && existsSync(outFs) && statSync(outFs).size > 1024) {
    console.log(`[${nn}] OK  ${name}`);
    ok++;
  } else {
    console.log(`[${nn}] FALHOU  ${name}`);
    fail++; fails.push(a.n);
  }
}
console.log(`\nResumo: ${ok} baixadas, ${skip} puladas, ${fail} falhas.`);
if (fails.length) console.log("Falhas (n):", fails.join(", "));
