// Extrai todas as aulas (titulo + download_link) de um curso da API interna da Kiwify.
// Uso: node 1-listar.mjs [courseId]
// Token (Authorization Bearer da sessao logada) deve estar em token.txt.

import { readFileSync, writeFileSync } from "node:fs";

const BASE = "https://admin-api.kiwify.com/v1/viewer";
const DEFAULT_COURSE = "73139235-0525-48e5-97cc-8acef121fce2";
const courseId = process.argv[2] || DEFAULT_COURSE;

const token = readFileSync(new URL("./token.txt", import.meta.url), "utf8").trim();
if (!token) { console.error("token.txt vazio."); process.exit(1); }

// store_id vem dentro do proprio JWT
function jwtPayload(t) {
  try { return JSON.parse(Buffer.from(t.split(".")[1], "base64url").toString("utf8")); }
  catch { return {}; }
}
const payload = jwtPayload(token);
const store = payload.store_id;
if (payload.exp) {
  const left = Math.round((payload.exp * 1000 - Date.now()) / 60000);
  console.log(`store=${store}  token expira em ~${left} min`);
}

const headers = {
  authorization: `Bearer ${token}`,
  accept: "application/json, text/plain, */*",
  origin: "https://members.kiwify.com",
  referer: "https://members.kiwify.com/",
  store,
  "user-agent": "Mozilla/5.0",
};

async function get(path) {
  const res = await fetch(`${BASE}${path}`, { headers });
  const text = await res.text();
  if (!res.ok) { console.error(`HTTP ${res.status} em ${path}\n${text.slice(0, 600)}`); process.exit(1); }
  return JSON.parse(text);
}

// 1) estrutura do curso
const courseData = await get(`/courses/${courseId}`);
writeFileSync(new URL("./curso_raw.json", import.meta.url), JSON.stringify(courseData, null, 2));
const course = courseData.course ?? courseData;
const modules = course.modules ?? course.classes ?? [];

// monta a lista de aulas (modulo + id + titulo)
const flat = [];
for (const m of modules) {
  const lessons = m.lessons ?? m.classes ?? [];
  for (const l of lessons) {
    flat.push({ moduleName: m.name ?? m.title ?? "", id: l.id, title: l.title ?? l.name ?? l.id });
  }
}
console.log(`\nCurso "${course.name ?? course.title ?? courseId}" -> ${flat.length} aula(s).`);

// 2) para cada aula, busca o download_link
const aulas = [];
let i = 0;
for (const f of flat) {
  i++;
  const d = await get(`/courses/${courseId}/lesson/${f.id}`);
  const lesson = d.lesson ?? d;
  const v = lesson.video ?? {};
  aulas.push({
    n: i,
    modulo: f.moduleName,
    titulo: lesson.title ?? f.title,
    download_link: v.download_link ?? null,
    stream_link: v.stream_link ?? null,
    duration: v.duration ?? null,
    video_status: lesson.video_status ?? null,
  });
  process.stdout.write(`  [${i}/${flat.length}] ${(lesson.title ?? f.title).slice(0, 50)}  ${v.download_link ? "OK" : "SEM LINK"}\n`);
}

writeFileSync(new URL("./aulas.json", import.meta.url), JSON.stringify(aulas, null, 2));
const semLink = aulas.filter(a => !a.download_link).length;
console.log(`\nSalvo aulas.json — ${aulas.length} aulas, ${semLink} sem link.`);
