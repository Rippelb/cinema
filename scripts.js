/* Jogo "O que você prefere?" — Filmes & Animes
 * - Ranking por Elo
 * - Histórico
 * - Filtros (todos/filmes/animes)
 * - Salvo automaticamente no localStorage
 * - Exportar / Importar JSON
 */

const STORAGE_KEY = "oqvp_game_v1";
const SCHEMA_VERSION = 1;

const DEFAULT_EXAMPLE_TEXT = [
  "anime: Attack on Titan",
  "anime: Fullmetal Alchemist",
  "anime: One Piece",
  "anime: Naruto",
  "filme: Interstellar",
  "filme: Matrix",
  "filme: Parasita",
  "filme: O Poderoso Chefão",
].join("\n");

function $(id) {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Elemento #${id} não encontrado`);
  return el;
}

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function nowMs() {
  return Date.now();
}

function formatWhen(ts) {
  const d = new Date(ts);
  const pad = (x) => String(x).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function normalizeText(s) {
  return String(s ?? "")
    .trim()
    .replace(/\s+/g, " ");
}

function fnv1a32(str) {
  // hash simples e determinístico (não criptográfico)
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = (h * 0x01000193) >>> 0;
  }
  return h >>> 0;
}

function makeId(name, kind) {
  const base = `${normalizeText(name).toLowerCase()}|${String(kind || "").toLowerCase()}`;
  return `i_${fnv1a32(base).toString(16)}`;
}

function kindLabel(kind) {
  if (kind === "filme") return "FILME";
  if (kind === "anime") return "ANIME";
  return "INDEF.";
}

function parseLineToItem(line) {
  const raw = normalizeText(line);
  if (!raw) return null;

  const m = raw.match(/^(anime|filme)\s*:\s*(.+)$/i);
  if (m) {
    const kind = m[1].toLowerCase();
    const name = normalizeText(m[2]);
    if (!name) return null;
    return { id: makeId(name, kind), name, kind };
  }

  // Sem prefixo
  const name = raw;
  return { id: makeId(name, "indefinido"), name, kind: "indefinido" };
}

function parseOptionsInput(text) {
  const t = String(text ?? "").trim();
  if (!t) return [];

  // JSON
  if (t.startsWith("[") || t.startsWith("{")) {
    const parsed = JSON.parse(t);
    const arr = Array.isArray(parsed) ? parsed : parsed.items;
    if (!Array.isArray(arr)) throw new Error("JSON inválido: esperado array ou objeto com campo 'items'.");

    const out = [];
    for (const it of arr) {
      if (typeof it === "string") {
        const item = parseLineToItem(it);
        if (item) out.push(item);
        continue;
      }
      if (it && typeof it === "object") {
        const name = normalizeText(it.name ?? it.title ?? it.nome);
        const kindRaw = normalizeText(it.kind ?? it.tipo ?? it.type);
        const kind = kindRaw ? kindRaw.toLowerCase() : "indefinido";
        if (!name) continue;
        const k = kind === "filme" || kind === "anime" ? kind : "indefinido";
        out.push({ id: makeId(name, k), name, kind: k });
        continue;
      }
    }
    return dedupeItems(out);
  }

  // Linhas
  const lines = t.split(/\r?\n/);
  const items = [];
  for (const line of lines) {
    const item = parseLineToItem(line);
    if (item) items.push(item);
  }
  return dedupeItems(items);
}

function dedupeItems(items) {
  const map = new Map();
  for (const it of items) {
    const name = normalizeText(it.name);
    const kind = it.kind === "filme" || it.kind === "anime" ? it.kind : "indefinido";
    if (!name) continue;
    const id = it.id || makeId(name, kind);
    map.set(id, { id, name, kind });
  }
  return Array.from(map.values());
}

function pairKey(aId, bId) {
  return aId < bId ? `${aId}|${bId}` : `${bId}|${aId}`;
}

function expectedScore(ra, rb) {
  return 1 / (1 + Math.pow(10, (rb - ra) / 400));
}

function kFactor(games) {
  // K decai com mais partidas para estabilizar
  // 40 -> ~20 conforme games cresce
  const g = Number(games || 0);
  return clamp(40 / (1 + g / 25), 18, 40);
}

function applyElo(ratings, games, winnerId, loserId) {
  const ra = ratings[winnerId] ?? 1000;
  const rb = ratings[loserId] ?? 1000;
  const ga = games[winnerId] ?? 0;
  const gb = games[loserId] ?? 0;
  const ea = expectedScore(ra, rb);
  const eb = expectedScore(rb, ra);
  const ka = kFactor(ga);
  const kb = kFactor(gb);

  const ra2 = ra + ka * (1 - ea);
  const rb2 = rb + kb * (0 - eb);

  ratings[winnerId] = Math.round(ra2);
  ratings[loserId] = Math.round(rb2);
  games[winnerId] = ga + 1;
  games[loserId] = gb + 1;
}

function makeDefaultState() {
  const items = parseOptionsInput(DEFAULT_EXAMPLE_TEXT);
  const ratings = {};
  const games = {};
  for (const it of items) {
    ratings[it.id] = 1000;
    games[it.id] = 0;
  }
  return {
    version: SCHEMA_VERSION,
    items,
    ratings,
    games,
    history: [],
    compared: {}, // pairKey -> count
    settings: { mode: "all" },
    stats: { rounds: 0, createdAt: nowMs(), updatedAt: nowMs() },
  };
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return makeDefaultState();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return makeDefaultState();

    const items = dedupeItems(Array.isArray(parsed.items) ? parsed.items : []);
    if (items.length < 2) return makeDefaultState();

    const ratings = typeof parsed.ratings === "object" && parsed.ratings ? parsed.ratings : {};
    const games = typeof parsed.games === "object" && parsed.games ? parsed.games : {};
    for (const it of items) {
      if (typeof ratings[it.id] !== "number") ratings[it.id] = 1000;
      if (typeof games[it.id] !== "number") games[it.id] = 0;
    }

    const history = Array.isArray(parsed.history) ? parsed.history.slice(0, 5000) : [];
    const compared = typeof parsed.compared === "object" && parsed.compared ? parsed.compared : {};
    const mode = parsed.settings?.mode;
    const settings = { mode: mode === "filme" || mode === "anime" ? mode : "all" };
    const stats = {
      rounds: Number(parsed.stats?.rounds || history.length || 0),
      createdAt: Number(parsed.stats?.createdAt || nowMs()),
      updatedAt: Number(parsed.stats?.updatedAt || nowMs()),
    };

    return { version: SCHEMA_VERSION, items, ratings, games, history, compared, settings, stats };
  } catch {
    return makeDefaultState();
  }
}

function saveState(state) {
  state.stats.updatedAt = nowMs();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function exportState(state) {
  const payload = {
    version: SCHEMA_VERSION,
    exportedAt: nowMs(),
    items: state.items,
    ratings: state.ratings,
    games: state.games,
    history: state.history,
    compared: state.compared,
    settings: state.settings,
    stats: state.stats,
  };
  return JSON.stringify(payload, null, 2);
}

function validateImported(data) {
  if (!data || typeof data !== "object") throw new Error("JSON inválido.");
  const items = dedupeItems(Array.isArray(data.items) ? data.items : []);
  if (items.length < 2) throw new Error("Importação inválida: precisa ter pelo menos 2 opções.");

  const ratings = typeof data.ratings === "object" && data.ratings ? data.ratings : {};
  const games = typeof data.games === "object" && data.games ? data.games : {};
  for (const it of items) {
    if (typeof ratings[it.id] !== "number") ratings[it.id] = 1000;
    if (typeof games[it.id] !== "number") games[it.id] = 0;
  }

  const history = Array.isArray(data.history) ? data.history.slice(0, 5000) : [];
  const compared = typeof data.compared === "object" && data.compared ? data.compared : {};
  const mode = data.settings?.mode;
  const settings = { mode: mode === "filme" || mode === "anime" ? mode : "all" };
  const stats = {
    rounds: Number(data.stats?.rounds || history.length || 0),
    createdAt: Number(data.stats?.createdAt || nowMs()),
    updatedAt: nowMs(),
  };

  return { version: SCHEMA_VERSION, items, ratings, games, history, compared, settings, stats };
}

function eligibleItems(state) {
  const mode = state.settings.mode;
  if (mode === "filme") return state.items.filter((it) => it.kind === "filme");
  if (mode === "anime") return state.items.filter((it) => it.kind === "anime");
  return state.items.slice();
}

function choosePair(state, lastPairKey) {
  const items = eligibleItems(state);
  if (items.length < 2) return null;

  // tenta achar par ainda não comparado (ou pouco comparado), evitando repetir o último
  const ids = items.map((it) => it.id);
  const maxTrials = 120;
  let best = null;
  let bestScore = Infinity;

  for (let t = 0; t < maxTrials; t++) {
    const a = ids[Math.floor(Math.random() * ids.length)];
    let b = a;
    while (b === a) b = ids[Math.floor(Math.random() * ids.length)];

    const pk = pairKey(a, b);
    if (pk === lastPairKey) continue;

    const c = Number(state.compared[pk] || 0);
    // score menor = mais desejável: prioriza pares inéditos
    const noise = Math.random() * 0.15;
    const score = c + noise;
    if (score < bestScore) {
      bestScore = score;
      best = { a, b, pk, c };
      if (c === 0) break; // ótimo, par inédito
    }
  }

  if (best) return best;

  // fallback: qualquer par
  const a = ids[0];
  const b = ids[1];
  return { a, b, pk: pairKey(a, b), c: Number(state.compared[pairKey(a, b)] || 0) };
}

function computeProgress(state) {
  const items = eligibleItems(state);
  const n = items.length;
  const totalPairs = n >= 2 ? (n * (n - 1)) / 2 : 0;
  let uniqueCompared = 0;
  for (const k in state.compared) {
    if (Object.prototype.hasOwnProperty.call(state.compared, k) && Number(state.compared[k] || 0) > 0) {
      const [a, b] = String(k).split("|");
      if (!a || !b) continue;
      // conta somente se ambos pertencem ao pool atual (modo)
      if (items.some((it) => it.id === a) && items.some((it) => it.id === b)) uniqueCompared++;
    }
  }
  const pct = totalPairs ? Math.round((uniqueCompared / totalPairs) * 100) : 0;
  return { n, totalPairs, uniqueCompared, pct };
}

function sortRanking(state) {
  const items = state.items.slice();
  items.sort((x, y) => {
    const rx = state.ratings[x.id] ?? 1000;
    const ry = state.ratings[y.id] ?? 1000;
    if (ry !== rx) return ry - rx;
    const gx = state.games[x.id] ?? 0;
    const gy = state.games[y.id] ?? 0;
    if (gy !== gx) return gy - gx;
    return x.name.localeCompare(y.name, "pt-BR");
  });
  return items;
}

function renderCounts(items) {
  const total = items.length;
  const filmes = items.filter((i) => i.kind === "filme").length;
  const animes = items.filter((i) => i.kind === "anime").length;
  const indef = items.filter((i) => i.kind !== "filme" && i.kind !== "anime").length;
  $("countTotal").textContent = String(total);
  $("countFilmes").textContent = String(filmes);
  $("countAnimes").textContent = String(animes);
  $("countIndef").textContent = String(indef);
}

function renderPreview(items) {
  const wrap = $("previewList");
  wrap.innerHTML = "";
  const slice = items.slice(0, 30);
  for (const it of slice) {
    const row = document.createElement("div");
    row.className = "previewItem";
    const name = document.createElement("div");
    name.className = "previewName";
    name.textContent = it.name;
    const kind = document.createElement("div");
    kind.className = "previewKind";
    kind.textContent = kindLabel(it.kind);
    row.appendChild(name);
    row.appendChild(kind);
    wrap.appendChild(row);
  }
  if (items.length === 0) {
    const empty = document.createElement("div");
    empty.className = "help";
    empty.textContent = "Nenhuma opção detectada ainda.";
    wrap.appendChild(empty);
  }
}

function renderRanking(state) {
  const list = $("rankList");
  list.innerHTML = "";
  const ranked = sortRanking(state);
  $("rankMeta").textContent = `${ranked.length} opções • ${state.stats.rounds} rodadas`;

  ranked.forEach((it, idx) => {
    const row = document.createElement("div");
    row.className = "rankItem";
    const left = document.createElement("div");
    left.className = "rankLeft";
    const pos = document.createElement("div");
    pos.className = "rankPos";
    pos.textContent = String(idx + 1);
    const nameWrap = document.createElement("div");
    const nm = document.createElement("div");
    nm.className = "rankName";
    nm.textContent = it.name;
    const kd = document.createElement("div");
    kd.className = "rankKind";
    kd.textContent = kindLabel(it.kind);
    nameWrap.appendChild(nm);
    nameWrap.appendChild(kd);
    left.appendChild(pos);
    left.appendChild(nameWrap);

    const right = document.createElement("div");
    right.className = "rankRight";
    const elo = document.createElement("div");
    elo.className = "rankElo";
    elo.textContent = String(state.ratings[it.id] ?? 1000);
    const games = document.createElement("div");
    games.className = "rankGames";
    games.textContent = `${state.games[it.id] ?? 0} jogos`;
    right.appendChild(elo);
    right.appendChild(games);

    row.appendChild(left);
    row.appendChild(right);
    list.appendChild(row);
  });
}

function renderHistory(state) {
  const wrap = $("historyList");
  wrap.innerHTML = "";

  const itemsById = new Map(state.items.map((it) => [it.id, it]));
  const last = state.history.slice(-12).reverse();
  if (last.length === 0) {
    const empty = document.createElement("div");
    empty.className = "help";
    empty.textContent = "Sem histórico ainda. Faça algumas escolhas.";
    wrap.appendChild(empty);
    return;
  }

  for (const h of last) {
    const a = itemsById.get(h.aId);
    const b = itemsById.get(h.bId);
    const w = itemsById.get(h.winnerId);
    if (!a || !b || !w) continue;

    const row = document.createElement("div");
    row.className = "historyItem";

    const top = document.createElement("div");
    top.className = "historyTop";
    const winner = document.createElement("div");
    winner.className = "historyWinner";
    winner.textContent = w.name;
    const when = document.createElement("div");
    when.className = "historyWhen";
    when.textContent = formatWhen(h.ts);
    top.appendChild(winner);
    top.appendChild(when);

    const pair = document.createElement("div");
    pair.className = "historyPair";
    pair.textContent = `${a.name}  vs  ${b.name}`;

    row.appendChild(top);
    row.appendChild(pair);
    wrap.appendChild(row);
  }
}

function renderArena(state, currentPair) {
  if (!currentPair) {
    $("metaLine").textContent = "Você precisa de pelo menos 2 opções no modo selecionado.";
    $("titleA").textContent = "—";
    $("titleB").textContent = "—";
    $("tagA").textContent = "—";
    $("tagB").textContent = "—";
    $("eloA").textContent = "—";
    $("eloB").textContent = "—";
    $("pickA").disabled = true;
    $("pickB").disabled = true;
    return;
  }

  const map = new Map(state.items.map((it) => [it.id, it]));
  const a = map.get(currentPair.a);
  const b = map.get(currentPair.b);
  if (!a || !b) return;

  $("pickA").disabled = false;
  $("pickB").disabled = false;
  $("titleA").textContent = a.name;
  $("titleB").textContent = b.name;
  $("tagA").textContent = kindLabel(a.kind);
  $("tagB").textContent = kindLabel(b.kind);
  $("eloA").textContent = `Elo: ${state.ratings[a.id] ?? 1000} • jogos: ${state.games[a.id] ?? 0}`;
  $("eloB").textContent = `Elo: ${state.ratings[b.id] ?? 1000} • jogos: ${state.games[b.id] ?? 0}`;

  const mode = state.settings.mode;
  const pool = eligibleItems(state).length;
  const modeLabel = mode === "filme" ? "Só filmes" : mode === "anime" ? "Só animes" : "Todos";
  const hintPair = currentPair.c ? `já apareceu ${currentPair.c}x` : "par inédito";
  $("metaLine").textContent = `${modeLabel} • ${pool} opções • ${hintPair}`;

  const prog = computeProgress(state);
  $("progressLabel").textContent = `Progresso do modo: ${prog.uniqueCompared}/${prog.totalPairs} pares`;
  $("progressHint").textContent = `${prog.pct}% coberto`;
  $("progressFill").style.width = `${prog.pct}%`;
  const pb = document.querySelector(".progressBar");
  if (pb) pb.setAttribute("aria-valuenow", String(prog.pct));
}

function setToastText(text) {
  // simples: reutiliza metaLine por 2.5s
  const el = $("metaLine");
  const prev = el.textContent;
  el.textContent = text;
  window.clearTimeout(setToastText._t);
  setToastText._t = window.setTimeout(() => {
    el.textContent = prev;
  }, 2500);
}

function openDialog(dialogEl) {
  if (typeof dialogEl.showModal === "function") dialogEl.showModal();
  else dialogEl.setAttribute("open", "open");
}

function closeDialog(dialogEl) {
  if (typeof dialogEl.close === "function") dialogEl.close();
  else dialogEl.removeAttribute("open");
}

function main() {
  const setupModal = $("setupModal");
  const importModal = $("importModal");

  let state = loadState();
  let lastPairKey = null;
  let currentPair = null;

  // init mode
  $("modeSelect").value = state.settings.mode;

  function recomputePair(reason) {
    currentPair = choosePair(state, lastPairKey);
    renderArena(state, currentPair);
    renderRanking(state);
    renderHistory(state);
    if (reason) $("metaLine").textContent = reason;
  }

  function doChoice(winnerId, loserId) {
    const pk = pairKey(winnerId, loserId);
    lastPairKey = pk;
    state.compared[pk] = Number(state.compared[pk] || 0) + 1;
    applyElo(state.ratings, state.games, winnerId, loserId);
    state.stats.rounds = Number(state.stats.rounds || 0) + 1;
    state.history.push({
      aId: currentPair?.a ?? winnerId,
      bId: currentPair?.b ?? loserId,
      winnerId,
      ts: nowMs(),
    });
    if (state.history.length > 5000) state.history.splice(0, state.history.length - 5000);
    saveState(state);
    recomputePair();
  }

  // handlers: picks
  $("pickA").addEventListener("click", () => {
    if (!currentPair) return;
    doChoice(currentPair.a, currentPair.b);
  });
  $("pickB").addEventListener("click", () => {
    if (!currentPair) return;
    doChoice(currentPair.b, currentPair.a);
  });
  $("btnSkip").addEventListener("click", () => {
    recomputePair("Par trocado.");
  });
  $("modeSelect").addEventListener("change", (e) => {
    const v = e.target.value;
    state.settings.mode = v === "filme" || v === "anime" ? v : "all";
    saveState(state);
    recomputePair();
  });

  // Setup modal
  function syncSetupPreview() {
    try {
      const items = parseOptionsInput($("optionsInput").value);
      renderCounts(items);
      renderPreview(items);
    } catch (err) {
      renderCounts([]);
      const wrap = $("previewList");
      wrap.innerHTML = "";
      const msg = document.createElement("div");
      msg.className = "help";
      msg.textContent = `Erro ao interpretar: ${err?.message || String(err)}`;
      wrap.appendChild(msg);
    }
  }

  $("btnOpenSetup").addEventListener("click", () => {
    // preenche textarea com a lista atual (formato texto)
    const lines = state.items.map((it) => (it.kind === "filme" || it.kind === "anime" ? `${it.kind}: ${it.name}` : it.name));
    $("optionsInput").value = lines.join("\n");
    syncSetupPreview();
    openDialog(setupModal);
  });

  $("btnFillExample").addEventListener("click", () => {
    $("optionsInput").value = DEFAULT_EXAMPLE_TEXT;
    syncSetupPreview();
  });
  $("optionsInput").addEventListener("input", () => syncSetupPreview());

  $("btnApplyOptions").addEventListener("click", (e) => {
    e.preventDefault();
    let items;
    try {
      items = parseOptionsInput($("optionsInput").value);
    } catch (err) {
      setToastText(`Erro: ${err?.message || String(err)}`);
      return;
    }
    if (items.length < 2) {
      setToastText("Adicione pelo menos 2 opções.");
      return;
    }

    // preserva ratings existentes quando possível
    const newRatings = {};
    const newGames = {};
    for (const it of items) {
      newRatings[it.id] = typeof state.ratings[it.id] === "number" ? state.ratings[it.id] : 1000;
      newGames[it.id] = typeof state.games[it.id] === "number" ? state.games[it.id] : 0;
    }

    state.items = items;
    state.ratings = newRatings;
    state.games = newGames;
    // zera comparações incompatíveis
    state.compared = {};
    state.history = [];
    state.stats.rounds = 0;
    saveState(state);
    closeDialog(setupModal);
    setToastText("Opções aplicadas e jogo reiniciado.");
    recomputePair();
  });

  // Export / Import
  $("btnExport").addEventListener("click", async () => {
    const json = exportState(state);
    try {
      await navigator.clipboard.writeText(json);
      setToastText("Exportado e copiado para a área de transferência.");
    } catch {
      // fallback: prompt
      window.prompt("Copie o JSON abaixo:", json);
    }
  });

  $("btnImport").addEventListener("click", () => {
    $("importInput").value = "";
    openDialog(importModal);
  });

  $("btnDoImport").addEventListener("click", (e) => {
    e.preventDefault();
    try {
      const parsed = JSON.parse($("importInput").value);
      state = validateImported(parsed);
      saveState(state);
      $("modeSelect").value = state.settings.mode;
      closeDialog(importModal);
      setToastText("Importação concluída.");
      lastPairKey = null;
      recomputePair();
    } catch (err) {
      setToastText(`Erro ao importar: ${err?.message || String(err)}`);
    }
  });

  // Reset / clear history
  $("btnReset").addEventListener("click", () => {
    const ok = window.confirm("Resetar tudo? Isso apaga ranking, histórico e comparações.");
    if (!ok) return;
    state = makeDefaultState();
    saveState(state);
    $("modeSelect").value = state.settings.mode;
    setToastText("Resetado. Exemplo carregado.");
    lastPairKey = null;
    recomputePair();
  });

  $("btnClearHistory").addEventListener("click", () => {
    const ok = window.confirm("Limpar histórico? (ranking permanece)");
    if (!ok) return;
    state.history = [];
    saveState(state);
    renderHistory(state);
    setToastText("Histórico limpo.");
  });

  // Primeira renderização
  recomputePair();
}

document.addEventListener("DOMContentLoaded", main);
