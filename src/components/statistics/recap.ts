import type { WatchScene } from "../../shared/watch-recap";

export const editions = [
  { id: "night", name: "夜航", cue: "希德笔下的月光海岸，静静显影" },
  { id: "scroll", name: "长卷", cue: "米友仁《云山图》，从右向左展卷" },
  { id: "premiere", name: "首映", cue: "洛特雷克的剧场海报，斜切换场" },
  { id: "bloom", name: "花信", cue: "梵高的鸢尾花，轻轻翻页" },
  { id: "court", name: "星庭", cue: "尼沙普尔的星形瓷砖，层层开合" },
  { id: "paper", name: "留白", cue: "圆山应举的白鹭，安静换页" },
] as const;
export type Edition = (typeof editions)[number]["id"];
export type Axis = "date" | "clock" | "echo";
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
  const date = scenes.map(moment);
  const clock = [...date].sort((a, b) => a.minute - b.minute || a.at - b.at);
  const sameMinute = byDay(date, (m) => m.minute);
  const anotherDay = byDay(date, (m) => m.work);
  const echo = clock.filter((m) => sameMinute.has(m.key));
  const days = new Set(date.map((m) => m.day)).size;
  const works = new Set(date.map((m) => m.work)).size;
  const hasPosters = date.some((m) => m.linked);
  return { date, clock, echo, sameMinute, anotherDay, days, works, hasPosters };
}

export function description(m: Moment) {
  const duration =
    m.seconds < 60 ? `${Math.round(m.seconds)} 秒` : `${Math.round(m.seconds / 60)} 分钟`;
  const episode =
    m.episodes > 1
      ? `连看 ${m.episodes} 集`
      : m.episodeNumber !== undefined
        ? `第 ${m.episodeNumber} 集`
        : "";
  const kind =
    m.type === "Movie"
      ? "电影"
      : m.seasonNumber === 0
        ? "特别篇"
        : m.seasonNumber !== undefined
          ? `第 ${m.seasonNumber} 季`
          : "剧集";
  return [kind, m.type === "Series" && episode, duration].filter(Boolean).join(" · ");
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
