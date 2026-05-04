const players = [
  { id: 660271, name: "大谷 翔平 (Shohei Ohtani)" },
  { id: 673548, name: "鈴木 誠也 (Seiya Suzuki)" },
  { id: 681082, name: "今永 昇太 (Shota Imanaga)" },
  { id: 622075, name: "千賀 滉大 (Kodai Senga)" },
  { id: 670167, name: "山本 由伸 (Yoshinobu Yamamoto)" },
  { id: 628317, name: "ダルビッシュ 有 (Yu Darvish)" },
  { id: 518489, name: "菊池 雄星 (Yusei Kikuchi)" },
  { id: 547179, name: "前田 健太 (Kenta Maeda)" },
  { id: 663629, name: "松井 裕樹 (Yuki Matsui)" }
];

const AUTO_REFRESH_MINUTES = 10;

const playerSelect = document.getElementById("playerSelect");
const seasonInput = document.getElementById("seasonInput");
const loadButton = document.getElementById("loadButton");
const statusText = document.getElementById("statusText");
const lastUpdated = document.getElementById("lastUpdated");
const hittingBody = document.getElementById("hittingBody");
const pitchingBody = document.getElementById("pitchingBody");
const rankingBody = document.getElementById("rankingBody");
const rankingMetric = document.getElementById("rankingMetric");
const leagueSelect = document.getElementById("leagueSelect");
const playerLink = document.getElementById("playerLink");
const themeToggle = document.getElementById("themeToggle");
const mobileNavItems = Array.from(document.querySelectorAll(".mobile-bottom-nav .nav-item"));

function getCurrentYear() {
  return new Date().getFullYear();
}

function formatDate(dt) {
  return new Intl.DateTimeFormat("ja-JP", {
    dateStyle: "medium",
    timeStyle: "medium"
  }).format(dt);
}

function slugifyName(name) {
  return name
    .toLowerCase()
    .replace(/[().]/g, "")
    .replace(/\s+/g, "-");
}

function getOfficialPlayerUrl(name, id) {
  const en = name.match(/\(([^)]+)\)/)?.[1] ?? name;
  return `https://www.mlb.com/ja/player/${slugifyName(en)}-${id}`;
}

function updateSelectedPlayerLink() {
  const selectedId = Number(playerSelect.value);
  const player = players.find((p) => p.id === selectedId);
  if (!player) {
    playerLink.textContent = "-";
    playerLink.removeAttribute("href");
    return;
  }
  playerLink.textContent = player.name;
  playerLink.href = getOfficialPlayerUrl(player.name, player.id);
}

function setStatus(text, isError = false) {
  statusText.textContent = text;
  statusText.style.color = isError ? "#ef4444" : "";
}

function addRow(target, label, value) {
  const tr = document.createElement("tr");
  const tdLabel = document.createElement("td");
  const tdValue = document.createElement("td");
  tdLabel.textContent = label;
  tdValue.textContent = value ?? "-";
  tr.appendChild(tdLabel);
  tr.appendChild(tdValue);
  target.appendChild(tr);
}

function formatAvgOps(value) {
  if (value === null || value === undefined || value === "") {
    return "-";
  }
  const text = String(value);
  if (text.startsWith("0.")) {
    return text.slice(1);
  }
  return text;
}

function fillHittingStats(stats = {}) {
  hittingBody.innerHTML = "";
  if (!stats.gamesPlayed && !stats.atBats) {
    addRow(hittingBody, "状態", "この年の打撃データはありません");
    return;
  }
  addRow(hittingBody, "試合", stats.gamesPlayed ?? "-");
  addRow(hittingBody, "打率", formatAvgOps(stats.avg));
  addRow(hittingBody, "本塁打", stats.homeRuns ?? "-");
  addRow(hittingBody, "打点", stats.rbi ?? "-");
  addRow(hittingBody, "安打", stats.hits ?? "-");
  addRow(hittingBody, "盗塁", stats.stolenBases ?? "-");
  addRow(hittingBody, "出塁率", stats.obp ?? "-");
  addRow(hittingBody, "長打率", stats.slg ?? "-");
  addRow(hittingBody, "OPS", formatAvgOps(stats.ops));
}

function fillPitchingStats(stats = {}) {
  pitchingBody.innerHTML = "";
  if (!stats.gamesPitched && !stats.inningsPitched) {
    addRow(pitchingBody, "状態", "この年の投手データはありません");
    return;
  }
  addRow(pitchingBody, "登板", stats.gamesPitched ?? "-");
  addRow(pitchingBody, "勝利", stats.wins ?? "-");
  addRow(pitchingBody, "敗戦", stats.losses ?? "-");
  addRow(pitchingBody, "防御率", stats.era ?? "-");
  addRow(pitchingBody, "投球回", stats.inningsPitched ?? "-");
  addRow(pitchingBody, "奪三振", stats.strikeOuts ?? "-");
  addRow(pitchingBody, "WHIP", stats.whip ?? "-");
}

function getStatsSplit(data, groupName) {
  const item = data?.stats?.find((s) => s.group?.displayName === groupName);
  return item?.splits?.[0]?.stat ?? null;
}

async function fetchPlayerStats(playerId, season) {
  const url = new URL(`https://statsapi.mlb.com/api/v1/people/${playerId}/stats`);
  url.searchParams.set("stats", "season");
  url.searchParams.set("group", "hitting,pitching");
  url.searchParams.set("season", String(season));
  url.searchParams.set("gameType", "R");

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`APIエラー: ${response.status}`);
  }
  return response.json();
}

function metricLabel(metricKey) {
  const labels = {
    avg: "打率",
    homeRuns: "本塁打",
    ops: "OPS",
    rbi: "打点",
    era: "防御率",
    gamesPitched: "登板数",
    strikeOuts: "奪三振"
  };
  return labels[metricKey] ?? metricKey;
}

function formatRankingValue(metricKey, value) {
  if (metricKey === "avg" || metricKey === "ops") {
    return formatAvgOps(value);
  }
  return String(value);
}

function renderRanking(rows) {
  rankingBody.innerHTML = "";
  const visibleRows = rows.filter((r) => r.value !== null).slice(0, 10);

  if (visibleRows.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 4;
    td.textContent = "ランキング対象データがありません。";
    tr.appendChild(td);
    rankingBody.appendChild(tr);
    return;
  }

  visibleRows.forEach((row, index) => {
    const tr = document.createElement("tr");
    const rankTd = document.createElement("td");
    const nameTd = document.createElement("td");
    const teamTd = document.createElement("td");
    const valueTd = document.createElement("td");
    rankTd.textContent = String(index + 1);
    if (row.url) {
      const link = document.createElement("a");
      link.href = row.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = row.name;
      nameTd.appendChild(link);
    } else {
      nameTd.textContent = row.name;
    }
    teamTd.textContent = row.teamAbbr ?? "-";
    valueTd.textContent = formatRankingValue(row.metricKey, row.value);
    tr.appendChild(rankTd);
    tr.appendChild(nameTd);
    tr.appendChild(teamTd);
    tr.appendChild(valueTd);
    rankingBody.appendChild(tr);
  });
}

function getLeaderCategory(metricKey) {
  const map = {
    avg: "battingAverage",
    homeRuns: "homeRuns",
    ops: "onBasePlusSlugging",
    rbi: "runsBattedIn",
    era: "earnedRunAverage",
    gamesPitched: "gamesPitched",
    strikeOuts: "strikeouts"
  };
  return map[metricKey] ?? "battingAverage";
}

function getLeaderStatGroup(metricKey) {
  if (["era", "gamesPitched", "strikeOuts"].includes(metricKey)) {
    return "pitching";
  }
  return "hitting";
}

async function fetchLeagueLeaders(metricKey, season) {
  const url = new URL("https://statsapi.mlb.com/api/v1/stats/leaders");
  url.searchParams.set("leaderCategories", getLeaderCategory(metricKey));
  url.searchParams.set("statGroup", getLeaderStatGroup(metricKey));
  url.searchParams.set("season", String(season));
  url.searchParams.set("limit", "10");
  url.searchParams.set("gameTypes", "R");
  url.searchParams.set(
    "leagueIds",
    leagueSelect.value === "all" ? "103,104" : leagueSelect.value
  );

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`ランキング取得エラー: ${response.status}`);
  }

  const data = await response.json();
  const leaders = data?.leagueLeaders?.[0]?.leaders ?? [];
  return leaders.map((entry) => ({
    name: entry?.person?.fullName ?? "-",
    metricKey,
    value: entry?.value ?? null,
    teamAbbr: entry?.team?.abbreviation ?? entry?.team?.name ?? "-",
    url:
      entry?.person?.id && entry?.person?.fullName
        ? `https://www.mlb.com/ja/player/${slugifyName(entry.person.fullName)}-${entry.person.id}`
        : null
  }));
}

async function buildLeagueRanking(season) {
  const metricKey = rankingMetric.value;
  const rows = await fetchLeagueLeaders(metricKey, season);
  renderRanking(rows);
}

async function loadStats() {
  const selectedId = Number(playerSelect.value);
  const season = Number(seasonInput.value);
  const playerName = players.find((p) => p.id === selectedId)?.name ?? "選手";

  setStatus(`${playerName} の ${season} 年成績を取得中...`);
  loadButton.disabled = true;

  try {
    const data = await fetchPlayerStats(selectedId, season);
    const hitting = getStatsSplit(data, "hitting");
    const pitching = getStatsSplit(data, "pitching");

    fillHittingStats(hitting ?? {});
    fillPitchingStats(pitching ?? {});
    await buildLeagueRanking(season);

    const now = new Date();
    lastUpdated.textContent = `最終更新: ${formatDate(now)}`;
    const leagueText =
      leagueSelect.value === "103"
        ? "アメリカン・リーグ"
        : leagueSelect.value === "104"
          ? "ナショナル・リーグ"
          : "MLB全体";
    setStatus(
      `最新データを表示しています。${leagueText} ランキング: ${metricLabel(rankingMetric.value)}`
    );
  } catch (error) {
    fillHittingStats({});
    fillPitchingStats({});
    renderRanking([]);
    setStatus(`取得に失敗しました: ${error.message}`, true);
  } finally {
    loadButton.disabled = false;
  }
}

function buildPlayerOptions() {
  playerSelect.innerHTML = "";
  players.forEach((player) => {
    const option = document.createElement("option");
    option.value = String(player.id);
    option.textContent = player.name;
    playerSelect.appendChild(option);
  });
}

function applyTheme(mode) {
  const isDark = mode === "dark";
  document.body.classList.toggle("dark", isDark);
  themeToggle.textContent = isDark ? "ライトモード" : "ダークモード";
  localStorage.setItem("theme", mode);
}

function initTheme() {
  const saved = localStorage.getItem("theme");
  applyTheme(saved === "dark" ? "dark" : "light");
}

function setActiveMobileNav(targetId) {
  mobileNavItems.forEach((item) => {
    item.classList.toggle("is-active", item.dataset.target === targetId);
  });
}

function setupMobileBottomNav() {
  if (mobileNavItems.length === 0) {
    return;
  }

  mobileNavItems.forEach((item) => {
    item.addEventListener("click", () => {
      const section = document.getElementById(item.dataset.target);
      if (!section) {
        return;
      }
      setActiveMobileNav(item.dataset.target);
      section.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible?.target?.id) {
        setActiveMobileNav(visible.target.id);
      }
    },
    { threshold: [0.35, 0.6, 0.8] }
  );

  ["controlsSection", "statsSection", "rankingSection"].forEach((id) => {
    const section = document.getElementById(id);
    if (section) {
      observer.observe(section);
    }
  });
}

function init() {
  initTheme();
  buildPlayerOptions();
  playerSelect.value = String(players[0].id);
  seasonInput.value = String(getCurrentYear());
  updateSelectedPlayerLink();

  loadButton.addEventListener("click", loadStats);
  rankingMetric.addEventListener("change", loadStats);
  leagueSelect.addEventListener("change", loadStats);
  playerSelect.addEventListener("change", () => {
    updateSelectedPlayerLink();
    loadStats();
  });
  themeToggle.addEventListener("click", () => {
    const next = document.body.classList.contains("dark") ? "light" : "dark";
    applyTheme(next);
  });
  setupMobileBottomNav();
  loadStats();

  setInterval(loadStats, AUTO_REFRESH_MINUTES * 60 * 1000);
}

init();
