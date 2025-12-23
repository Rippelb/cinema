/* Jogo "O que você prefere?" — Filmes & Animes
 * - Ranking por Elo
 * - Histórico
 * - Filtros (todos/filmes/animes)
 * - Salvo automaticamente no localStorage
 * - Exportar / Importar JSON
 */

const STORAGE_KEY = "oqvp_game_tournament_v1";
const SCHEMA_VERSION = 1;

// Opções padrão (filmes + animes) — conforme sua lista
const DEFAULT_EXAMPLE_TEXT = [
  "filme: Pearl",
  "filme: O Silêncio dos Inocentes",
  "filme: Close",
  "filme: Ilha do Medo",
  "filme: O Pior Vizinho do Mundo",
  "filme: Todo Mundo em Pânico",
  "filme: O Terminal",
  "filme: Colega de Quarto",
  "filme: A Babá",
  "anime: O Castelo Animado",
  "anime: Cyberpunk",
  "anime: Demon Slayer",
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

function shuffleInPlace(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function makeDefaultState() {
  const items = parseOptionsInput(DEFAULT_EXAMPLE_TEXT);
  return {
    version: SCHEMA_VERSION,
    items,
    history: [],
    tournament: makeTournament(items),
    stats: { rounds: 0, createdAt: nowMs(), updatedAt: nowMs() },
  };
}

function makeTournament(items) {
  const ids = items.map((it) => it.id);
  shuffleInPlace(ids);
  const t = {
    round: 1,
    active: ids, // ids ainda no torneio
    eliminated: [], // ids eliminados
    roundWinners: [],
    queue: [],
    current: null,
    finished: false,
    championId: null,
  };
  buildRound(t);
  return t;
}

function buildRound(t) {
  t.queue = [];
  t.roundWinners = [];
  t.current = null;

  const ids = t.active.slice();
  shuffleInPlace(ids);
  if (ids.length % 2 === 1) {
    // bye: último avança automaticamente
    t.roundWinners.push(ids.pop());
  }
  for (let i = 0; i < ids.length; i += 2) {
    t.queue.push({ a: ids[i], b: ids[i + 1] });
  }
  t.current = t.queue.shift() ?? null;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return makeDefaultState();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return makeDefaultState();

    const items = dedupeItems(Array.isArray(parsed.items) ? parsed.items : []);
    if (items.length < 2) return makeDefaultState();

    const history = Array.isArray(parsed.history) ? parsed.history.slice(0, 5000) : [];
    const stats = {
      rounds: Number(parsed.stats?.rounds || history.length || 0),
      createdAt: Number(parsed.stats?.createdAt || nowMs()),
      updatedAt: Number(parsed.stats?.updatedAt || nowMs()),
    };

    const t = parsed.tournament && typeof parsed.tournament === "object" ? parsed.tournament : null;
    const tournament = hydrateTournament(t, items);
    return { version: SCHEMA_VERSION, items, history, tournament, stats };
  } catch {
    return makeDefaultState();
  }
}

function hydrateTournament(t, items) {
  const idsSet = new Set(items.map((it) => it.id));
  const safeArr = (x) => (Array.isArray(x) ? x.filter((id) => idsSet.has(id)) : []);
  const round = Number(t?.round || 1);
  const active = safeArr(t?.active);
  const eliminated = safeArr(t?.eliminated);
  const finished = Boolean(t?.finished);
  const championId = idsSet.has(t?.championId) ? t.championId : null;
  const roundWinners = safeArr(t?.roundWinners);
  const queue = Array.isArray(t?.queue)
    ? t.queue
        .filter((p) => p && idsSet.has(p.a) && idsSet.has(p.b) && p.a !== p.b)
        .map((p) => ({ a: p.a, b: p.b }))
    : [];
  const current = t?.current && idsSet.has(t.current.a) && idsSet.has(t.current.b) ? { a: t.current.a, b: t.current.b } : null;

  let out = { round, active, eliminated, roundWinners, queue, current, finished, championId };
  // Se estiver inconsistente, recria
  if (out.active.length < 2 && !out.finished) out = makeTournament(items);
  if (!out.finished && !out.current) {
    if (out.queue.length > 0) out.current = out.queue.shift();
    else buildRound(out);
  }
  if (out.finished && !out.championId && out.active.length === 1) out.championId = out.active[0];
  return out;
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
    history: state.history,
    tournament: state.tournament,
    stats: state.stats,
  };
  return JSON.stringify(payload, null, 2);
}

function validateImported(data) {
  if (!data || typeof data !== "object") throw new Error("JSON inválido.");
  const items = dedupeItems(Array.isArray(data.items) ? data.items : []);
  if (items.length < 2) throw new Error("Importação inválida: precisa ter pelo menos 2 opções.");

  const history = Array.isArray(data.history) ? data.history.slice(0, 5000) : [];
  const stats = {
    rounds: Number(data.stats?.rounds || history.length || 0),
    createdAt: Number(data.stats?.createdAt || nowMs()),
    updatedAt: nowMs(),
  };

  const tournament = hydrateTournament(data.tournament, items);
  return { version: SCHEMA_VERSION, items, history, tournament, stats };
}

function remainingItems(state) {
  const alive = new Set(state.tournament.active);
  return state.items.filter((it) => alive.has(it.id));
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
  const alive = remainingItems(state);
  alive.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const elim = state.tournament.eliminated.length;
  $("rankMeta").textContent = `${alive.length} restantes • ${elim} eliminados`;

  alive.forEach((it, idx) => {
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
    const status = document.createElement("div");
    status.className = "rankElo";
    status.textContent = "NO JOGO";
    const round = document.createElement("div");
    round.className = "rankGames";
    round.textContent = `rodada ${state.tournament.round}`;
    right.appendChild(status);
    right.appendChild(round);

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
  const t = state.tournament;
  if (t.finished && t.championId) {
    const champ = state.items.find((x) => x.id === t.championId);
    $("metaLine").textContent = "Campeão definido!";
    $("pickA").disabled = true;
    $("pickB").disabled = true;
    $("tagA").textContent = champ ? kindLabel(champ.kind) : "—";
    $("titleA").textContent = champ ? champ.name : "—";
    $("eloA").textContent = "CAMPEÃO";
    $("tagB").textContent = "—";
    $("titleB").textContent = "—";
    $("eloB").textContent = "—";

    $("progressLabel").textContent = "Torneio finalizado";
    $("progressHint").textContent = champ ? `Campeão: ${champ.name}` : "—";
    $("progressFill").style.width = "100%";
    const pb = document.querySelector(".progressBar");
    if (pb) pb.setAttribute("aria-valuenow", "100");
    return;
  }

  if (!currentPair) {
    $("metaLine").textContent = "Você precisa de pelo menos 2 opções para iniciar o torneio.";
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
  $("eloA").textContent = `Rodada ${t.round} • escolha para avançar`;
  $("eloB").textContent = `Rodada ${t.round} • escolha para avançar`;

  const total = state.items.length;
  const restam = t.active.length;
  const elim = t.eliminated.length;
  const doneInRound = t.roundWinners.length;
  $("metaLine").textContent = t.finished
    ? `Campeão definido!`
    : `Rodada ${t.round} • Restam ${restam}/${total} • Eliminados ${elim}`;

  // Progresso da rodada (aproximado)
  const played = doneInRound; // winners escolhidos nesta rodada (inclui bye)
  const totalAdv = Math.ceil(restam / 2);
  const pct = totalAdv ? Math.round((played / totalAdv) * 100) : 0;
  $("progressLabel").textContent = t.finished ? "Torneio finalizado" : `Progresso da rodada: ${played}/${totalAdv} avanços`;
  $("progressHint").textContent = t.finished ? `Campeão: ${state.items.find((x) => x.id === t.championId)?.name || "—"}` : `${pct}%`;
  $("progressFill").style.width = `${pct}%`;
  const pb = document.querySelector(".progressBar");
  if (pb) pb.setAttribute("aria-valuenow", String(pct));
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
  let currentPair = state.tournament.current;

  function recomputePair(reason) {
    currentPair = state.tournament.current;
    renderArena(state, currentPair);
    renderRanking(state);
    renderHistory(state);
    if (reason) $("metaLine").textContent = reason;
  }

  function advanceTournament(winnerId, loserId) {
    const t = state.tournament;
    if (t.finished) return;

    // registra eliminação
    t.eliminated.push(loserId);
    t.active = t.active.filter((id) => id !== loserId);
    t.roundWinners.push(winnerId);

    state.stats.rounds = Number(state.stats.rounds || 0) + 1;
    state.history.push({
      aId: currentPair?.a ?? winnerId,
      bId: currentPair?.b ?? loserId,
      winnerId,
      ts: nowMs(),
      round: t.round,
    });
    if (state.history.length > 5000) state.history.splice(0, state.history.length - 5000);

    // próximo confronto da rodada
    t.current = t.queue.shift() ?? null;

    // terminou a rodada?
    if (!t.current) {
      // atualiza "active" para os vencedores da rodada
      t.active = t.roundWinners.slice();

      if (t.active.length <= 1) {
        t.finished = true;
        t.championId = t.active[0] ?? winnerId;
        t.current = null;
      } else {
        t.round += 1;
        buildRound(t);
      }
    }

    saveState(state);
    recomputePair();
  }

  // handlers: picks
  $("pickA").addEventListener("click", () => {
    if (!currentPair) return;
    advanceTournament(currentPair.a, currentPair.b);
  });
  $("pickB").addEventListener("click", () => {
    if (!currentPair) return;
    advanceTournament(currentPair.b, currentPair.a);
  });
  $("btnSkip").addEventListener("click", () => {
    const t = state.tournament;
    if (!t.current) return;
    // joga o confronto atual pro fim da fila e puxa o próximo
    t.queue.push(t.current);
    t.current = t.queue.shift() ?? null;
    saveState(state);
    recomputePair("Confronto trocado.");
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

    state.items = items;
    state.history = [];
    state.stats.rounds = 0;
    state.tournament = makeTournament(items);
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
      closeDialog(importModal);
      setToastText("Importação concluída.");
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
    setToastText("Resetado. Exemplo carregado.");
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
