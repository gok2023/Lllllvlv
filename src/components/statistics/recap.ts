import type { WatchScene } from "../../shared/watch-recap";

export const editions = [
  { id: "night", name: "夜航", cue: "海报沿潮线升起，月牙记下每个观影日" },
  { id: "scroll", name: "长卷", cue: "从右向左展卷，在米友仁的云山间以朱印记日" },
  { id: "premiere", name: "首映", cue: "洛特雷克的剧场海报，沿舞步的斜线套印" },
  { id: "bloom", name: "花信", cue: "枝叶从日期分出，海报在鸢尾花间舒展" },
  { id: "court", name: "星庭", cue: "沿星砖连起日期，海报从中心向外镶嵌" },
  { id: "paper", name: "留白", cue: "白鹭身边一笔细墨，留出安静的间隔" },
] as const;
export type Edition = (typeof editions)[number]["id"];
export type Axis = "panorama" | "calendar" | "day" | "clock" | "echo";
export const pad = (n: number) => String(n).padStart(2, "0");

function daypart(hour: number) {
  if (hour < 5) return "凌晨";
  if (hour < 8) return "清晨";
  if (hour < 11) return "上午";
  if (hour < 13) return "中午";
  if (hour < 17) return "午后";
  if (hour < 19) return "傍晚";
  if (hour < 23) return "夜晚";
  return "深夜";
}

function moment(scene: WatchScene) {
  const d = new Date(scene.at);
  const monthDay = `${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
  const year = d.getFullYear();
  const minute = d.getHours() * 60 + d.getMinutes();
  return {
    ...scene,
    monthDay,
    month: d.getMonth(),
    year,
    date: `${year}.${monthDay}`,
    // Civil day difference, including across a daylight saving change.
    day: Date.UTC(year, d.getMonth(), d.getDate()) / 86400000,
    weekday: "星期" + "日一二三四五六"[d.getDay()],
    daypart: daypart(d.getHours()),
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
    minute,
  };
}
export type Moment = ReturnType<typeof moment>;

// Keep Gregorian ordering and exact local time. The scroll adds a traditional date as a caption.
let lunarCalendar: Intl.DateTimeFormat | undefined;
export function scrollStamp(m: Moment) {
  const hour = "子丑寅卯辰巳午未申酉戌亥"[Math.floor((m.minute + 60) / 120) % 12] + "时";
  lunarCalendar ??= new Intl.DateTimeFormat("zh-CN-u-ca-chinese", {
    month: "long",
    day: "numeric",
  });
  if (lunarCalendar.resolvedOptions().calendar !== "chinese") return { date: m.weekday, hour };
  const parts = lunarCalendar.formatToParts(m.at);
  const month = parts.find((p) => p.type === "month")?.value;
  const day = Number(parts.find((p) => p.type === "day")?.value);
  if (!month || !(day >= 1 && day <= 30)) return { date: m.weekday, hour };
  const number =
    day % 10 === 0
      ? ["", "初十", "二十", "三十"][day / 10]
      : "初十廿"[Math.floor(day / 10)] + "〇一二三四五六七八九"[day % 10];
  return { date: "农历" + month + number, hour };
}

function byDay<T>(all: Moment[], identify: (m: Moment) => T) {
  const groups = new Map<T, Map<number, Moment>>();
  for (const m of all) {
    const category = identify(m);
    let days = groups.get(category);
    if (!days) {
      days = new Map();
      groups.set(category, days);
    }
    if (!days.has(m.day)) days.set(m.day, m);
  }
  // One representative per local day. A pause and resume cannot create a reunion.
  const next = new Map<string, Moment>();
  for (const days of groups.values()) {
    if (days.size < 2) continue;
    const list = [...days.values()];
    for (let i = 0; i < list.length; i++) next.set(list[i].key, list[(i + 1) % list.length]);
  }
  return next;
}

export function arrange(scenes: WatchScene[]) {
  const date = scenes.map(moment).sort((a, b) => a.at - b.at);
  const clock = [...date].sort((a, b) => a.minute - b.minute || a.at - b.at);
  const sameMinute = byDay(date, (m) => m.minute);
  const anotherDay = byDay(date, (m) => m.work);
  const echo = clock.filter((m) => sameMinute.has(m.key));
  const hasPosters = date.some((m) => m.linked);
  return {
    date,
    clock,
    echo,
    sameMinute,
    anotherDay,
    hasPosters,
  };
}

export function duration(seconds: number) {
  const value = Math.max(1, Math.round(seconds));
  if (value < 60) return value + " 秒";
  const minutes = Math.round(value / 60);
  if (minutes < 60) return minutes + " 分钟";
  const rest = minutes % 60;
  return Math.floor(minutes / 60) + " 小时" + (rest ? " " + rest + " 分钟" : "");
}

function seasonName(season?: number) {
  return season === 0 ? "特别篇" : season !== undefined ? `第 ${season} 季` : "";
}

export function installment(m: Moment) {
  if (m.type === "Movie") return "电影";
  const episode = m.episodeNumber !== undefined ? `第 ${m.episodeNumber} 集` : "";
  return (
    [m.type === "Episode" && "未关联剧集", seasonName(m.seasonNumber), episode]
      .filter(Boolean)
      .join(" · ") || "剧集"
  );
}

// Only abbreviate an observed, gapless set of episode numbers. Never infer missing episodes.
export function episodeLabel(entries: Moment[], count: number) {
  if (!count) return "";
  const fallback = "剧集共 " + count + " 集";
  const first = entries[0];
  const numbers = new Set<number>();
  for (const m of entries) {
    if (
      m.work !== first.work ||
      m.seasonNumber !== first.seasonNumber ||
      m.episode === undefined ||
      m.episodeNumber === undefined
    )
      return fallback;
    numbers.add(m.episodeNumber);
  }
  if (numbers.size !== count) return fallback;
  const sorted = [...numbers].sort((a, b) => a - b);
  const consecutive = sorted[count - 1] - sorted[0] === count - 1;
  if (!consecutive && count > 3) return fallback;
  const numbersLabel =
    count > 1 && consecutive ? sorted[0] + "–" + sorted[count - 1] : sorted.join("、");
  return [seasonName(first.seasonNumber), "第 " + numbersLabel + " 集"].filter(Boolean).join(" · ");
}

export function daySummary(day: {
  works: Map<string, Moment>;
  standalone: number;
  episodes: Set<number>;
  seconds: number;
}) {
  const movies = [...day.works.values()].filter((m) => m.type === "Movie").length;
  const shows = day.works.size - movies - day.standalone;
  const known = day.episodes.size - day.standalone;
  return [
    movies ? movies + " 部电影" : null,
    shows ? shows + " 部剧" + (known ? "（" + known + " 集）" : "") : null,
    day.standalone ? day.standalone + " 集未关联剧集" : null,
    duration(day.seconds),
  ]
    .filter(Boolean)
    .join(" · ");
}
export function dayLabel(m: Moment) {
  return m.year + " 年 " + (m.month + 1) + " 月 " + new Date(m.at).getDate() + " 日";
}

export function description(m: Moment) {
  return installment(m) + " · 播放 " + duration(m.seconds);
}

export function loadChoice<T extends string>(key: string, choices: readonly T[]): T {
  try {
    const value = localStorage.getItem("watch-recap." + key);
    return choices.find((choice) => choice === value) ?? choices[0];
  } catch {
    return choices[0];
  }
}

export function saveChoice(key: string, value: string) {
  try {
    localStorage.setItem("watch-recap." + key, value);
  } catch {
    /* Optional preference. */
  }
}
