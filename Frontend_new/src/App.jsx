import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BatteryFull,
  Brain,
  CalendarDays,
  Camera,
  CheckCircle2,
  ChevronLeft,
  Clock3,
  Heart,
  Home,
  LocateFixed,
  MapPin,
  Menu,
  MessageCircle,
  Plus,
  Play,
  Search,
  ShoppingBag,
  Sparkles,
  Sun,
  User,
  Users,
  Wifi,
} from "lucide-react";

function cn(...classes) {
  return classes.filter(Boolean).join(" ");
}

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000";
const IMAGE_SEARCH_ENDPOINT = import.meta.env.VITE_IMAGE_SEARCH_ENDPOINT || "";
const IMAGE_CDN_TEMPLATE = import.meta.env.VITE_IMAGE_CDN_TEMPLATE || "";
const HK_DISNEY_CASTLE_BG = "/hongkong-disney-castle.png";
const BASIC_PICSUM_FALLBACK = "https://picsum.photos/1600/900";
const DESTINATION_MEDIA_FALLBACKS = [
  { pattern: /东京迪士尼|东京迪士尼乐园|tokyo disney/i, url: "https://source.unsplash.com/featured/1600x900/?tokyo,disney,castle" },
  { pattern: /故宫|紫禁城|forbidden city/i, url: "https://source.unsplash.com/featured/1600x900/?forbidden,city,beijing,palace" },
  { pattern: /三坊七巷|福州|fuzhou/i, url: "https://source.unsplash.com/featured/1600x900/?fuzhou,ancient,street,china" },
  { pattern: /卢浮宫|louvre/i, url: "https://source.unsplash.com/featured/1600x900/?paris,louvre,architecture,sunset" },
];
const LEGACY_TRAVEL_DESTINATION_PATTERNS = [/香港迪士尼乐园|港迪|hong kong disney|hongkong disneyland/i];
const WEEKDAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEKDAYS_ZH = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];
const FRONTEND_TRAVEL_RE = /港|澳门|迪士尼|旅行|旅游|出行|出游|出门|路线|攻略|机位|穿搭|拍照|出片|景点|目的地|五一|国庆|春节|假期|长假|小长假|出国|境外|海外|机票|航班|签证|酒店|订票|weekend|holiday/i;
const DEBUG_COPY_RE = /(FastAPI|trigger_echo|联调链路|后端|调试|mock|Mock|实时 AI 返回结果)/gi;
const INTENT_LABELS = {
  travel: "出行意图",
  food: "下班探店",
  life: "周末居家",
  growth: "睡前焦虑",
  none: "无明确意图",
};

function toISODate(d) {
  const yyyy = String(d.getFullYear());
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

function fromISODate(iso) {
  const [y, m, d] = String(iso || "").split("-").map((v) => Number(v));
  if (!y || !m || !d) return null;
  return new Date(y, m - 1, d);
}

function nextDateForWeekdayEn(weekdayEn, baseDate = new Date()) {
  const idx = WEEKDAYS_EN.indexOf(weekdayEn);
  if (idx === -1) return toISODate(baseDate);
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  const diff = (idx - d.getDay() + 7) % 7;
  d.setDate(d.getDate() + diff);
  return toISODate(d);
}

function computeWeekdayMeta(dateISO) {
  const d = fromISODate(dateISO);
  if (!d) return { weekdayEn: "", weekdayZh: "" };
  return { weekdayEn: WEEKDAYS_EN[d.getDay()], weekdayZh: WEEKDAYS_ZH[d.getDay()] };
}

function computeFallbackDateKind(dateISO) {
  const d = fromISODate(dateISO);
  if (!d) return "workday";
  return d.getDay() === 0 || d.getDay() === 6 ? "weekend" : "workday";
}

function normalizeSceneKey(value) {
  return ["travel", "food", "life", "growth"].includes(value) ? value : "";
}

function isHongKongDisneyText(value) {
  return /香港迪士尼|港迪|hong kong disney|hongkong disney/i.test(String(value || ""));
}

function matchesLegacyTravelDestination(value) {
  return LEGACY_TRAVEL_DESTINATION_PATTERNS.some((pattern) => pattern.test(String(value || "")));
}

function deriveIntentKeyFromResponse(data, fallbackContext) {
  const directKey = normalizeSceneKey(data?.intent_key);
  if (directKey) return directKey;
  if (data?.selected_candidate_id || data?.travel_overview) return "travel";
  return normalizeSceneKey(inferSceneKeyFromContext(fallbackContext));
}

function cleanBusinessText(value, fallback = "") {
  const text = String(value || "")
    .replace(DEBUG_COPY_RE, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  return text || fallback;
}

function dedupeTextList(values, limit = Infinity) {
  const seen = new Set();
  const normalized = [];

  for (const value of values || []) {
    const text = cleanBusinessText(value);
    if (!text) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(text);
    if (normalized.length >= limit) break;
  }

  return normalized;
}

function normalizeTagText(value) {
  return cleanBusinessText(String(value || "").replace(/^#+/, ""));
}

function joinKeywordParts(parts) {
  return parts
    .map((part) => String(part || "").trim())
    .filter(Boolean)
    .join(" ");
}

function buildImageKeyword(city, poi, scene) {
  return joinKeywordParts([city, poi, scene]);
}

function fillKeywordTemplate(template, keyword) {
  if (!template) return "";
  if (template.includes("{keyword}")) {
    return template.replaceAll("{keyword}", encodeURIComponent(keyword));
  }
  return template;
}

function resolveDynamicImageRequest(keyword) {
  const normalizedKeyword = cleanBusinessText(keyword);
  if (!normalizedKeyword) return null;
  if (IMAGE_CDN_TEMPLATE) {
    return { type: "direct", url: fillKeywordTemplate(IMAGE_CDN_TEMPLATE, normalizedKeyword) };
  }
  if (IMAGE_SEARCH_ENDPOINT) {
    return { type: "search", url: `${IMAGE_SEARCH_ENDPOINT}?keyword=${encodeURIComponent(normalizedKeyword)}` };
  }
  return null;
}

function buildPicsumSeedUrl(seedSource) {
  const normalizedSeed = cleanBusinessText(seedSource);
  if (!normalizedSeed) return BASIC_PICSUM_FALLBACK;
  return `https://picsum.photos/seed/${encodeURIComponent(normalizedSeed)}/1600/900`;
}

function getDestinationImageUrl(destination) {
  const normalizedDestination = cleanBusinessText(destination);
  if (!normalizedDestination) return BASIC_PICSUM_FALLBACK;

  const match = DESTINATION_MEDIA_FALLBACKS.find(({ pattern }) => pattern.test(normalizedDestination));
  if (match?.url) {
    return match.url;
  }

  return buildPicsumSeedUrl(normalizedDestination);
}

function buildKeywordVisualCandidates(keyword, matchText = "", destination = "") {
  const normalizedKeyword = cleanBusinessText(keyword);
  const normalizedMatchText = cleanBusinessText(matchText, normalizedKeyword);
  const seededDestination = cleanBusinessText(destination, normalizedKeyword || normalizedMatchText);

  return dedupeTextList([
    ...DESTINATION_MEDIA_FALLBACKS.filter(({ pattern }) => pattern.test(`${normalizedKeyword} ${normalizedMatchText}`)).map(({ url }) => url),
    getDestinationImageUrl(seededDestination),
    BASIC_PICSUM_FALLBACK,
  ]);
}

function isHongKongDisneyScenario(aiData, userContext) {
  const travelOverview = aiData?.travel_overview;
  const travelDetail = aiData?.travel_detail;
  return [
    travelOverview?.destination,
    travelOverview?.headline,
    travelOverview?.subline,
    travelDetail?.destination,
    travelDetail?.title,
    userContext?.recent_behavior,
    userContext?.location_status,
  ].some(isHongKongDisneyText);
}

function isWhitelistedLegacyTravelDestination(aiData, userContext) {
  const travelOverview = aiData?.travel_overview;
  const travelDetail = aiData?.travel_detail;
  return [
    travelOverview?.destination,
    travelOverview?.headline,
    travelOverview?.subline,
    travelDetail?.destination,
    travelDetail?.title,
    userContext?.recent_behavior,
    userContext?.location_status,
  ].some(matchesLegacyTravelDestination);
}

function shouldUseLegacyTravelVisuals(aiData, userContext) {
  return isWhitelistedLegacyTravelDestination(aiData, userContext);
}

const svgDataUri = (svg) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

const makePoster = ({ title, subtitle, badge, colorA, colorB, lines = [] }) =>
  svgDataUri(`
  <svg xmlns="http://www.w3.org/2000/svg" width="800" height="480" viewBox="0 0 800 480">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${colorA}" />
        <stop offset="100%" stop-color="${colorB}" />
      </linearGradient>
      <linearGradient id="overlay" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="rgba(0,0,0,0.05)" />
        <stop offset="100%" stop-color="rgba(0,0,0,0.4)" />
      </linearGradient>
    </defs>
    <rect width="800" height="480" fill="url(#g)"/>
    <rect width="800" height="480" fill="rgba(255,255,255,0.04)"/>
    <circle cx="650" cy="80" r="140" fill="rgba(255,255,255,0.10)"/>
    <circle cx="120" cy="380" r="180" fill="rgba(255,255,255,0.08)"/>
    <rect x="36" y="36" rx="22" ry="22" width="160" height="44" fill="rgba(0,0,0,0.22)"/>
    <text x="58" y="64" font-size="24" font-weight="700" fill="white" font-family="Arial, PingFang SC, Microsoft YaHei, sans-serif">${badge}</text>
    <text x="42" y="154" font-size="52" font-weight="800" fill="white" font-family="Arial, PingFang SC, Microsoft YaHei, sans-serif">${title}</text>
    <text x="42" y="198" font-size="24" fill="rgba(255,255,255,0.88)" font-family="Arial, PingFang SC, Microsoft YaHei, sans-serif">${subtitle}</text>
    ${lines.map((line, i) => `<text x="42" y="${262 + i * 36}" font-size="22" fill="rgba(255,255,255,0.86)" font-family="Arial, PingFang SC, Microsoft YaHei, sans-serif">• ${line}</text>`).join("")}
    <rect x="564" y="126" rx="28" ry="28" width="188" height="250" fill="rgba(0,0,0,0.22)" stroke="rgba(255,255,255,0.18)"/>
    <circle cx="658" cy="206" r="42" fill="rgba(255,255,255,0.16)"/>
    <circle cx="658" cy="206" r="18" fill="rgba(255,255,255,0.88)"/>
    <text x="603" y="292" font-size="26" font-weight="700" fill="white" font-family="Arial, PingFang SC, Microsoft YaHei, sans-serif">收藏灵感</text>
    <text x="603" y="326" font-size="18" fill="rgba(255,255,255,0.75)" font-family="Arial, PingFang SC, Microsoft YaHei, sans-serif">适合前端展示</text>
  </svg>
  `);

function GlassCard({ title, right, children, className = "" }) {
  return (
    <div className={cn("overflow-hidden rounded-[26px] border border-white/10 bg-black/40 shadow-[0_20px_60px_rgba(0,0,0,0.4)] backdrop-blur-2xl", className)}>
      {(title || right) && (
        <div className="flex items-center justify-between border-b border-white/5 bg-white/5 px-6 py-4">
          <div className="text-[15px] font-semibold text-white">{title}</div>
          {right}
        </div>
      )}
      <div className="px-6 py-5">{children}</div>
    </div>
  );
}

function Chip({ icon: Icon, children }) {
  return (
    <div className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-full border border-white/5 bg-white/10 px-3 py-1.5 text-[11px] text-white/90 backdrop-blur-md">
      {Icon ? <Icon className="h-3.5 w-3.5" /> : null}
      <span>{children}</span>
    </div>
  );
}

function SourceItem({ title, tag, meta, className = "" }) {
  return (
    <div className={cn("flex items-center gap-4 rounded-2xl border border-white/5 bg-white/5 p-4", className)}>
      <div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-white/15 to-white/5">
        <Play className="z-10 h-5 w-5 text-white/90" />
        <div className="absolute inset-0 bg-black/20" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[14px] font-semibold text-white/95">{title}</div>
        <div className="mt-1.5 flex items-center gap-2">
          <div className="inline-flex rounded-full bg-white/10 px-2 py-0.5 text-[10px] text-white/80">{tag}</div>
          <div className="text-[11px] text-white/60">{meta}</div>
        </div>
      </div>
    </div>
  );
}

function DynamicImage({ keyword, alt, className = "", overlayLabel = "", fallbackLabel = "等待素材", src = "", sourceCandidates = [], matchText = "", destination = "" }) {
  const [imageState, setImageState] = useState({ loading: true, candidates: [], activeIndex: 0, error: false });

  useEffect(() => {
    const request = resolveDynamicImageRequest(keyword);
    let cancelled = false;
    const fallbackCandidates = dedupeTextList([
      src,
      ...(Array.isArray(sourceCandidates) ? sourceCandidates : []),
      ...buildKeywordVisualCandidates(keyword, matchText, destination),
      BASIC_PICSUM_FALLBACK,
    ]);

    const assignCandidates = (candidates) => {
      const normalizedCandidates = dedupeTextList(candidates);
      setImageState({
        loading: normalizedCandidates.length > 0,
        candidates: normalizedCandidates,
        activeIndex: 0,
        error: normalizedCandidates.length === 0,
      });
    };

    if (!request) {
      assignCandidates(fallbackCandidates);
      return undefined;
    }

    if (request.type === "direct") {
      assignCandidates([request.url, ...fallbackCandidates]);
      return undefined;
    }

    setImageState({ loading: true, candidates: fallbackCandidates, activeIndex: 0, error: fallbackCandidates.length === 0 });
    fetch(request.url)
      .then((response) => {
        if (!response.ok) throw new Error("image_search_bad_status");
        return response.json();
      })
      .then((payload) => {
        if (cancelled) return;
        const url = payload?.image_url || payload?.url || payload?.data?.[0]?.image_url || payload?.results?.[0]?.src?.large || payload?.results?.[0]?.urls?.regular || "";
        assignCandidates([url, ...fallbackCandidates]);
      })
      .catch(() => {
        if (!cancelled) {
          assignCandidates(fallbackCandidates);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [destination, keyword, matchText, sourceCandidates, src]);

  const safeKeyword = cleanBusinessText(keyword);
  const activeUrl = imageState.candidates[imageState.activeIndex] || "";

  const advanceCandidate = () => {
    setImageState((prev) => {
      const nextIndex = prev.activeIndex + 1;
      if (nextIndex < prev.candidates.length) {
        return { ...prev, activeIndex: nextIndex, loading: true, error: false };
      }
      const guaranteedFallbackIndex = prev.candidates.indexOf(BASIC_PICSUM_FALLBACK);
      if (guaranteedFallbackIndex !== -1 && prev.activeIndex !== guaranteedFallbackIndex) {
        return { ...prev, activeIndex: guaranteedFallbackIndex, loading: true, error: false };
      }
      return { ...prev, loading: false, error: true };
    });
  };

  return (
    <div className={cn("relative overflow-hidden bg-[radial-gradient(circle_at_top,rgba(94,234,212,0.18),transparent_42%),linear-gradient(135deg,rgba(15,118,110,0.46),rgba(8,47,73,0.9))]", className)}>
      {activeUrl ? (
        <img
          src={activeUrl}
          alt={alt || safeKeyword || fallbackLabel}
          className="h-full w-full object-cover"
          onLoad={() => setImageState((prev) => ({ ...prev, loading: false, error: false }))}
          onError={advanceCandidate}
        />
      ) : null}
      <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/18 to-transparent" />
      {!activeUrl ? (
        <div className="absolute inset-0 flex flex-col justify-between p-3">
          <div className="flex items-center justify-between gap-2">
            {overlayLabel ? <span className="rounded-full bg-white/12 px-2 py-1 text-[9px] font-black text-white/80 backdrop-blur-md">{overlayLabel}</span> : <span />}
            <span className="rounded-full border border-white/10 bg-black/25 px-2 py-1 text-[9px] text-white/55">{imageState.loading ? "匹配中" : imageState.error ? "暂无图源" : fallbackLabel}</span>
          </div>
          <div>
            <div className="text-[10px] font-bold tracking-[0.18em] text-white/55">目的地灵感</div>
            <div className="mt-1 line-clamp-2 text-[12px] font-bold leading-5 text-white/88">{safeKeyword || fallbackLabel}</div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function buildTravelInspirationFeed(llmData, destination, destinationCity, tripStyle, routeStops, packSubline) {
  const rawFeed = llmData?.inspiration_feed && typeof llmData.inspiration_feed === "object" ? llmData.inspiration_feed : {};
  const detailTags = Array.isArray(llmData?.travel_detail?.tags) ? llmData.travel_detail.tags.map(normalizeTagText) : [];
  const rawTags = Array.isArray(rawFeed.tags) ? rawFeed.tags.map(normalizeTagText) : [];
  const routeHighlights = Array.isArray(routeStops)
    ? routeStops.flatMap((stop) => [normalizeTagText(stop?.name), normalizeTagText(stop?.highlight)])
    : [];
  const sceneTag = dedupeTextList([
    ...rawTags,
    ...detailTags,
    ...routeHighlights,
    normalizeTagText(tripStyle),
    "晴天",
  ]).find((tag) => tag && tag !== destination && tag !== destinationCity) || "晴天";

  const tags = dedupeTextList([
    destinationCity,
    destination,
    ...rawTags,
    ...detailTags,
    sceneTag,
    "晴天",
  ], 4);

  const coverKeyword = cleanBusinessText(
    rawFeed.cover_keyword,
    buildImageKeyword(destinationCity || destination, destination, dedupeTextList([sceneTag, normalizeTagText(tripStyle), "旅行街景"], 2).join(" "))
  );

  return {
    mediaType: rawFeed.media_type === "video_frame" ? "video_frame" : "image",
    mediaUrl: cleanBusinessText(rawFeed.media_url),
    tags,
    coverKeyword,
    destinationSeed: cleanBusinessText(destination, destinationCity),
    title: cleanBusinessText(rawFeed.title, destination ? `${destination}目的地灵感` : "目的地灵感"),
    description: cleanBusinessText(rawFeed.description, packSubline),
    sourceCandidates: buildKeywordVisualCandidates(coverKeyword, [destinationCity, destination, ...tags].filter(Boolean).join(" "), destination || destinationCity),
  };
}

function InspirationPreviewCard({ title, subtitle, keyword, badge }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.06] shadow-[0_12px_30px_rgba(0,0,0,0.2)]">
      <DynamicImage keyword={keyword} alt={title} overlayLabel={badge} fallbackLabel={title} destination={title} className="h-[92px] w-full" />
      <div className="p-3">
        <div className="line-clamp-1 text-[12px] font-black text-white">{title}</div>
        {subtitle ? <div className="mt-1 line-clamp-2 text-[10px] leading-4 text-white/55">{subtitle}</div> : null}
      </div>
    </div>
  );
}

function DestinationInspirationHero({ feed, destination, routeStops, useLegacyTravelVisuals }) {
  const previewItems = Array.isArray(routeStops) && routeStops.length > 0
    ? routeStops.slice(0, 3).map((stop, index) => ({
        id: `${stop.seq || index}-${stop.name}`,
        title: stop.name,
        subtitle: stop.highlight || `${destination || "目的地"}灵感节点`,
        keyword: stop.image_search_keyword,
        badge: `灵感 ${stop.seq || index + 1}`,
      }))
    : (feed?.tags || []).slice(0, 3).map((tag, index) => ({
        id: `${tag}-${index}`,
        title: `#${tag}`,
        subtitle: `${destination || "目的地"} 相关灵感`,
        keyword: buildImageKeyword(destination, tag, "旅行街景"),
        badge: "标签",
      }));

  return (
    <section className="mb-4 overflow-hidden rounded-[28px] border border-white/10 bg-black/38 shadow-[0_24px_80px_rgba(0,0,0,0.42)] backdrop-blur-2xl">
      <div className="relative min-h-[248px] overflow-hidden border-b border-white/8">
        {useLegacyTravelVisuals ? (
          <img src={TRAVEL_ASSETS.guide} alt={destination || "目的地灵感"} className="absolute inset-0 h-full w-full object-cover object-[48%_58%] opacity-90" />
        ) : (
          <DynamicImage
            src={feed?.mediaUrl}
            keyword={feed?.coverKeyword}
            alt={destination || "目的地灵感"}
            overlayLabel={feed?.mediaType === "video_frame" ? "视频帧" : "目的地灵感"}
            fallbackLabel={destination || "目的地灵感"}
            sourceCandidates={feed?.sourceCandidates}
            matchText={[destination, ...(feed?.tags || [])].filter(Boolean).join(" ")}
            destination={feed?.destinationSeed || destination}
            className="absolute inset-0 h-full w-full"
          />
        )}
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(255,255,255,0.14),transparent_30%),linear-gradient(to_top,rgba(2,6,23,0.92),rgba(2,6,23,0.24)_48%,rgba(2,6,23,0.35))]" />
        <div className="relative flex h-full flex-col justify-between p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <div className="text-[11px] font-black tracking-[0.18em] text-cyan-100/75">目的地灵感</div>
              <h2 className="mt-2 text-[28px] font-black leading-tight text-white">{feed?.title || destination || "旅行灵感"}</h2>
            </div>
            <div className="rounded-full border border-white/10 bg-black/28 px-3 py-1 text-[10px] font-bold text-white/75 backdrop-blur-md">
              {feed?.mediaType === "video_frame" ? "动态视频帧" : "高清图像"}
            </div>
          </div>
          <div>
            {feed?.description ? <p className="max-w-[290px] text-[13px] leading-6 text-white/78">{feed.description}</p> : null}
            <div className="mt-4 flex flex-wrap gap-2">
              {(feed?.tags || []).map((tag) => (
                <span key={tag} className="rounded-full border border-white/10 bg-black/25 px-3 py-1.5 text-[11px] font-bold text-white/86 backdrop-blur-md">
                  #{normalizeTagText(tag)}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
      {previewItems.length > 0 ? (
        <div className="grid grid-cols-3 gap-3 p-3">
          {previewItems.map((item) => (
            <InspirationPreviewCard key={item.id} title={item.title} subtitle={item.subtitle} keyword={item.keyword} badge={item.badge} />
          ))}
        </div>
      ) : null}
    </section>
  );
}

function MiniCollectionCard({ title, tag, meta, thumbSrc, crop, keyword }) {
  const imagePosition =
    tag === "妆容" || tag === "穿搭"
      ? "object-[52%_42%]"
      : tag === "交通" || tag === "口岸"
        ? "object-[36%_58%]"
        : "object-[50%_48%]";

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/5 shadow-[0_12px_32px_rgba(0,0,0,0.18)]">
      <div className="relative h-[92px] w-full overflow-hidden bg-white/5">
        {thumbSrc && crop ? (
          <div
            className="h-full w-full bg-cover saturate-[1.08] contrast-[1.04]"
            style={{ backgroundImage: `url(${thumbSrc})`, backgroundSize: "200% 200%", backgroundPosition: crop }}
          />
        ) : thumbSrc ? (
          <img src={thumbSrc} alt={title} className={cn("h-full w-full object-cover saturate-[1.08] contrast-[1.04]", imagePosition)} />
        ) : keyword ? (
          <DynamicImage keyword={keyword} alt={title} overlayLabel={tag} fallbackLabel={title} destination={title} className="h-full w-full" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-white/15 to-white/5">
            <Play className="h-4 w-4 text-white/85" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
        <div className="absolute left-2 top-2 rounded-md bg-black/45 px-2 py-1 text-[9px] font-bold text-white/85 backdrop-blur-md">收藏视频</div>
        <div className="absolute right-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/45 backdrop-blur-md">
          <Play className="h-3 w-3 text-white/90" />
        </div>
        <div className="absolute bottom-2 left-2 right-2 truncate text-[11px] font-black text-white drop-shadow">{title}</div>
      </div>
      <div className="p-3">
        <div className="mt-2 flex items-center gap-2">
          <span className="whitespace-nowrap rounded-full bg-teal-300/15 px-2 py-0.5 text-[10px] font-bold text-teal-100">{tag}</span>
          <span className="truncate text-[10px] text-white/45">{meta}</span>
        </div>
      </div>
    </div>
  );
}

function SignalStat({ label, value, tone = "text-white" }) {
  return (
    <div className="rounded-2xl border border-white/10 bg-white/[0.07] px-3 py-3">
      <div className="text-[10px] font-semibold text-white/45">{label}</div>
      <div className={cn("mt-1 text-[17px] font-black leading-none", tone)}>{value}</div>
    </div>
  );
}

function ActionTodo({ done, title, desc }) {
  return (
    <div className="flex gap-3 rounded-2xl border border-white/5 bg-white/5 p-3">
      <div className={cn("mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full", done ? "bg-teal-400 text-black" : "border border-white/20 text-white/50")}>
        {done ? <CheckCircle2 className="h-3.5 w-3.5" /> : <div className="h-1.5 w-1.5 rounded-full bg-white/35" />}
      </div>
      <div>
        <div className="text-[13px] font-bold text-white">{title}</div>
        <div className="mt-1 text-[12px] leading-5 text-white/55">{desc}</div>
      </div>
    </div>
  );
}

function CommerceButton({ children, className = "" }) {
  return (
    <button className={cn("rounded-xl px-3 py-3 text-[12px] font-black text-white shadow-lg transition active:scale-[0.98]", className)}>
      {children}
    </button>
  );
}

// RouteSketch：接受 AI 下发的交通路线数据；无数据时返回 null（不显示错误默认值）
function RouteSketch({ routeData }) {
  if (!routeData) return null;

  const { title, subtitle, duration, nodes } = routeData;
  if (!Array.isArray(nodes) || nodes.length === 0) return null;

  return (
    <div className="mb-4 overflow-hidden rounded-2xl border border-teal-300/15 bg-teal-400/[0.08] p-4">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <div className="text-[13px] font-bold text-teal-200">{title}</div>
          {subtitle ? <div className="mt-1 text-[11px] text-white/45">{subtitle}</div> : null}
        </div>
        {duration ? <div className="whitespace-nowrap rounded-full bg-teal-300/15 px-2.5 py-1 text-[10px] font-bold text-teal-100">{duration}</div> : null}
      </div>
      <div className="relative">
        <div className="absolute left-6 right-6 top-[15px] h-[2px] bg-gradient-to-r from-teal-300 via-white/55 to-pink-300" />
        <div className={cn("relative grid gap-1.5", nodes.length <= 4 ? "grid-cols-4" : "grid-cols-3")}>
          {nodes.map((node, i) => (
            <div key={`${node.name}-${i}`} className="text-center">
              <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-black/60 text-[11px] font-black text-white shadow-lg">{i + 1}</div>
              <div className="mt-2 min-h-[28px] text-[10px] font-bold leading-[14px] text-white">{node.name}</div>
              <div className="mt-1 text-[9px] leading-3 text-white/45">{node.sub}</div>
            </div>
          ))}
        </div>
      </div>
      {routeData.tips?.length > 0 ? (
        <div className="mt-4 space-y-2 rounded-2xl border border-white/5 bg-black/24 p-3 text-[12px] leading-5 text-white/78">
          {routeData.tips.map((tip, i) => (
            <div key={i}>{tip}</div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function buildTopologyPoints(nodes) {
  if (!Array.isArray(nodes) || nodes.length === 0) return [];
  return nodes.map((node, index) => {
    const progress = nodes.length === 1 ? 0.5 : index / (nodes.length - 1);
    const x = 12 + progress * 76;
    const y = 56 + Math.sin(progress * Math.PI) * -12 + (index % 2 === 0 ? 10 : -10);
    return { ...node, x, y };
  });
}

function RouteTopology({ routes, title, subtitle }) {
  if (!Array.isArray(routes) || routes.length === 0) return null;

  const points = buildTopologyPoints(routes);
  const polyline = points.map((point) => `${point.x},${point.y}`).join(" ");

  return (
    <div className="relative mb-3 overflow-hidden rounded-2xl border border-white/10 bg-[radial-gradient(circle_at_top,rgba(94,234,212,0.16),transparent_36%),linear-gradient(135deg,#0f172a,#0f3d3f_52%,#111827)] p-4">
      <div className="mb-3 flex items-start justify-between gap-3">
        <div>
          {title ? <div className="text-[13px] font-bold text-white">{title}</div> : null}
          {subtitle ? <div className="mt-1 text-[11px] leading-5 text-white/52">{subtitle}</div> : null}
        </div>
        <span className="rounded-full bg-white/8 px-2.5 py-1 text-[10px] font-bold text-white/55">抽象拓扑图</span>
      </div>
      <div className="relative h-[220px] overflow-hidden rounded-[20px] border border-white/6 bg-black/15">
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.04)_1px,transparent_1px)] bg-[size:24px_24px]" />
        <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
          <polyline points={polyline} fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
          <polyline points={polyline} fill="none" stroke="rgba(94,234,212,0.95)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="2.5 2.5" />
          {points.map((point, index) => (
            <g key={`${point.name}-${index}`}>
              <circle cx={point.x} cy={point.y} r="4.2" fill="rgba(94,234,212,0.2)" />
              <circle cx={point.x} cy={point.y} r="2" fill="#5eead4" />
            </g>
          ))}
        </svg>
        <div className="absolute inset-x-3 bottom-3 grid grid-cols-3 gap-2">
          {routes.map((route, index) => (
            <div key={`${route.name}-${index}`} className="rounded-xl border border-white/8 bg-black/22 px-2.5 py-2 text-[10px] text-white/82 backdrop-blur-md">
              <div className="font-black text-teal-100">{route.seq || index + 1}</div>
              <div className="mt-1 line-clamp-1 font-bold">{route.name}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function TravelRouteOverlay() {
  const stops = [
    { top: "76%", left: "24%", color: "bg-teal-300" },
    { top: "63%", left: "35%", color: "bg-cyan-200" },
    { top: "50%", left: "48%", color: "bg-pink-300" },
    { top: "34%", left: "55%", color: "bg-yellow-200" },
    { top: "25%", left: "67%", color: "bg-lime-200" },
    { top: "36%", left: "79%", color: "bg-sky-300" },
    { top: "58%", left: "72%", color: "bg-orange-200" },
    { top: "68%", left: "55%", color: "bg-violet-300" },
    { top: "48%", left: "48%", color: "bg-pink-200" },
  ];

  return (
    <div className="relative mb-3 h-[300px] overflow-hidden rounded-2xl border border-white/10 bg-[#101816]">
      <img src={TRAVEL_ASSETS.parkmap} alt="目的地游玩路线示意图" className="absolute inset-0 h-full w-full object-cover object-[50%_54%] opacity-90" />
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_45%_35%,rgba(45,212,191,0.16),transparent_35%),linear-gradient(to_top,rgba(0,0,0,0.22),rgba(0,0,0,0.05))]" />
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
        <path d="M24 76 C28 69, 31 66, 35 63 S43 55, 48 50 S52 40, 55 34 S61 26, 67 25 S76 28, 79 36 S78 51, 72 58 S62 67, 55 68 S48 58, 48 48" fill="none" stroke="rgba(94,234,212,0.95)" strokeWidth="1.35" strokeDasharray="3 3" />
        <path d="M48 50 C44 57, 44 65, 55 68" fill="none" stroke="rgba(251,191,36,0.82)" strokeWidth="0.8" strokeDasharray="2 3" />
      </svg>
      {stops.map((stop, i) => (
        <div key={i} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ top: stop.top, left: stop.left }}>
          <div className={cn("flex h-7 w-7 items-center justify-center rounded-full border border-white/55 text-[11px] font-black text-black shadow-[0_0_20px_rgba(45,212,191,0.5)]", stop.color)}>{i + 1}</div>
        </div>
      ))}
    </div>
  );
}

function TopBar() {
  const tabs = ["关注", "北京", "推荐", "商城"];
  return (
    <div className="pointer-events-none absolute left-0 right-0 top-0 z-40 px-6 pt-[6px] text-white">
      <div className="mb-4 flex items-center justify-between pt-2 text-sm font-semibold opacity-95">
        <span>9:41</span>
        <div className="flex items-center gap-1.5">
          <Wifi className="h-4 w-4" />
          <BatteryFull className="h-5 w-5" />
        </div>
      </div>
      <div className="flex items-center justify-between text-white/95 drop-shadow-md">
        <Menu className="h-7 w-7" />
        <div className="flex items-center gap-6 text-[17px] font-semibold">
          {tabs.map((tab) => (
            <div key={tab} className="relative pb-1.5">
              <span className={tab === "推荐" ? "text-white" : "text-white/70"}>{tab}</span>
              {tab === "推荐" && <div className="absolute bottom-0 left-[20%] right-[20%] h-[3px] rounded-full bg-white" />}
            </div>
          ))}
        </div>
        <Search className="h-7 w-7" />
      </div>
    </div>
  );
}

function BottomBar() {
  return (
    <div className="absolute bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-black/82 px-7 pb-5 pt-2.5 backdrop-blur-xl">
      <div className="flex items-end justify-between text-white">
        {[
          { icon: <Home className="h-5.5 w-5.5" />, title: "首页", active: true },
          { icon: <Users className="h-5.5 w-5.5" />, title: "朋友" },
          { icon: <div className="-mt-1 rounded-2xl bg-white px-4 py-2.5 text-black"><Plus className="h-6 w-6" /></div>, title: "" },
          { icon: <MessageCircle className="h-5.5 w-5.5" />, title: "消息" },
          { icon: <User className="h-5.5 w-5.5" />, title: "我" },
        ].map((item, i) => (
          <div key={i} className={cn("flex flex-col items-center gap-1 text-[11px] font-semibold", item.active ? "text-white" : "text-white/60")}>
            {item.icon}
            {item.title}
          </div>
        ))}
      </div>
    </div>
  );
}

function DouyinVideoFeed({
  videoUrl,
  author,
  desc,
  children,
  isBlurred,
  backgroundImageClass = "object-cover object-center scale-100",
  backgroundOverlayClass = "bg-gradient-to-t from-black via-black/50 to-transparent",
}) {
  return (
    <div className="absolute inset-0 z-0 overflow-hidden bg-black">
      <motion.div
        animate={{ filter: isBlurred ? "blur(20px) brightness(0.3)" : "blur(0px) brightness(0.8)" }}
        transition={{ duration: 0.4 }}
        className="absolute inset-0 h-[860px]"
      >
        <img src={videoUrl} alt="Video Feed" className={cn("h-full w-full", backgroundImageClass)} />
        <div className={cn("absolute inset-0", backgroundOverlayClass)} />
      </motion.div>

      <motion.div
        animate={{ opacity: isBlurred ? 0 : 1, x: isBlurred ? 20 : 0 }}
        className="absolute bottom-[280px] right-4 z-10 flex flex-col items-center gap-6 text-white/95 drop-shadow-lg"
      >
        {[
          { icon: <img src="https://i.pravatar.cc/100?img=33" className="h-11 w-11 rounded-full border-2 border-white" />, title: "+" },
          { icon: <Heart className="h-8 w-8 fill-white text-white" />, title: "12.4w" },
          { icon: <MessageCircle className="h-8 w-8 fill-white text-white" />, title: "820" },
          { icon: <ShoppingBag className="h-8 w-8 text-white" />, title: "购买" },
        ].map((item, i) => (
          <div key={i} className="flex flex-col items-center gap-1">
            {item.icon}
            <span className="text-xs font-semibold">{item.title}</span>
          </div>
        ))}
      </motion.div>

      <motion.div
        animate={{ opacity: isBlurred ? 0 : 1 }}
        className="absolute bottom-[110px] left-5 z-10 space-y-2.5 text-white/95 drop-shadow-md"
      >
        <div className="flex items-center gap-3">
          <div className="text-[17px] font-bold">{author}</div>
        </div>
        <p className="line-clamp-2 w-[280px] text-[14px] leading-6">{desc}</p>
      </motion.div>

      {children}
    </div>
  );
}

function WakeupCard({ config, aiState, onDetails }) {
  const llmData = aiState?.data;
  const isLoading = Boolean(aiState?.loading);
  const isFallback = Boolean(aiState?.error);
  const needsConfirm = aiState?.error === "not_confirmed" || aiState?.error === "needs_confirm";
  const isTriggered = llmData?.trigger !== false;

  // reasoning 仅供调试，严禁渲染到用户界面
  useEffect(() => {
    if (llmData?.reasoning) {
      console.debug("[Mark&Go reasoning]", llmData.reasoning);
    }
  }, [llmData]);

  // 动态 Chips：当 AI 返回 travel_overview 时，用真实出发地/行程类型覆盖静态配置
  const travelOv = (!isLoading && !isFallback) ? llmData?.travel_overview : null;
  const displayedSceneTitle = travelOv?.destination
    ? `${travelOv.destination}出逃`
    : config.sceneTitle;
  const displayedChips = travelOv
    ? [
        { icon: CalendarDays, text: travelOv.trip_type || config.chips[0]?.text || "" },
        { icon: MapPin, text: travelOv.departure_city ? `${travelOv.departure_city}出发` : (config.chips[1]?.text || "") },
        { icon: Heart, text: config.chips[2]?.text || "合并收藏" },
      ]
    : config.chips;

  const headline = isLoading
    ? "Mark&Go 正在读取你的时空状态..."
    : llmData?.card_copy || config.headline;
  const subline = isLoading
    ? "正在根据你当前的时间、地点和最近行为生成更贴合的行动建议。"
    : needsConfirm
      ? "请先在左侧模拟器点击“确认状态”，Mark&Go 会提前思考；刷到这里时会直接展示思考后的卡片。"
    : isFallback
      ? "当前先展示保底内容；稍后会自动更新为更贴合当前状态的建议。"
      : cleanBusinessText(travelOv?.subline || config.subline, config.subline);
  const statusText = isLoading ? "AI 推演中" : needsConfirm ? "待确认" : isFallback ? "本地兜底" : isTriggered ? "AI 唤醒" : "AI 闲聊";
  const primaryText = llmData?.action_plan?.button_text || "查看详情";

  return (
    <motion.div
      initial={{ opacity: 0, y: 40, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 20, scale: 0.95 }}
      transition={{ duration: 0.4, type: "spring", bounce: 0.3 }}
      className="absolute bottom-[230px] left-5 right-5 z-30"
    >
      <div className="overflow-hidden rounded-[26px] border border-white/15 bg-black/65 shadow-[0_25px_60px_rgba(0,0,0,0.6)] backdrop-blur-3xl">
        <div className={cn("px-6 py-4", config.gradientClass)}>
          <div className="flex items-center justify-between text-white">
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4" />
              <div className="text-[14px] font-extrabold tracking-tight">{displayedSceneTitle}</div>
            </div>
            <div className="rounded-full bg-black/20 px-2.5 py-0.5 text-[10px] font-semibold">{statusText}</div>
          </div>
        </div>

        <div className="p-6">
          <div className="mb-4 flex flex-nowrap gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {displayedChips.map((chip, i) => (
              <Chip key={i} icon={chip.icon}>{chip.text}</Chip>
            ))}
          </div>

          <h1 className="text-[26px] font-black leading-[1.2] tracking-tight text-white">{headline}</h1>
          <p className="mt-3 line-clamp-3 text-[14px] leading-6 text-white/80">{subline}</p>

          <div className="mt-6 flex gap-3">
            <button className="flex-1 rounded-[16px] bg-white/10 px-4 py-3.5 text-sm font-semibold text-white/80 backdrop-blur-xl">不感兴趣</button>
            <button
              onClick={onDetails}
              disabled={isLoading}
              className={cn("flex flex-[1.5] items-center justify-center gap-2 rounded-[16px] px-4 py-3.5 text-sm font-bold text-white shadow-lg", config.btnColorClass)}
            >
              {isLoading ? "生成中..." : primaryText} <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function DetailContainer({ onBack, title, desc, children }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: "100%" }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: "100%" }}
      transition={{ duration: 0.4, type: "spring", bounce: 0.2 }}
      className="absolute inset-0 z-40 overflow-y-auto overscroll-contain px-5 pb-[120px] pt-20 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <button onClick={onBack} className="mb-6 flex w-fit items-center gap-1 rounded-full border border-white/10 bg-black/40 px-3 py-1.5 text-sm font-semibold text-white/80 backdrop-blur-md">
        <ChevronLeft className="h-4 w-4" /> 返回视频
      </button>

      <div className="mb-6">
        <h1 className="text-[32px] font-black leading-tight text-white">{title}</h1>
        <p className="mt-2 text-[15px] leading-6 text-white/70">{desc}</p>
      </div>

      <div className="space-y-5">
        {children}
      </div>
    </motion.div>
  );
}

function AIActionPlanCard({ llmData, className = "" }) {
  const plan = llmData?.action_plan;
  if (!plan?.items?.length) return null;
  const normalizedItems = plan.items
    .map((item) => (typeof item === "string"
      ? { title: cleanBusinessText(item), desc: "" }
      : { title: cleanBusinessText(item?.title), desc: cleanBusinessText(item?.desc) }))
    .filter((item) => item.title);

  // reasoning 仅供调试，严禁渲染到用户界面
  useEffect(() => {
    if (llmData?.reasoning) {
      console.debug("[Mark&Go AIActionPlan reasoning]", llmData.reasoning);
    }
  }, [llmData]);

  return (
    <GlassCard
      title={cleanBusinessText(plan.title, "Mark&Go 行动清单")}
      right={<span className="rounded-full bg-cyan-300/15 px-2 py-1 text-xs font-bold text-cyan-100">动态生成</span>}
      className={className}
    >
      <div className="space-y-3">
        {normalizedItems.map((item, i) => (
          <div key={`${item.title}-${i}`} className="flex gap-3 rounded-2xl border border-white/5 bg-white/5 p-3 text-[14px] leading-6 text-white/90">
            <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-cyan-200" />
            <div>
              <div>{item.title}</div>
              {item.desc ? <div className="mt-1 text-[12px] leading-5 text-white/55">{item.desc}</div> : null}
            </div>
          </div>
        ))}
      </div>
      {plan.button_text ? (
        <button className="mt-5 w-full rounded-xl bg-cyan-500 py-3 text-sm font-black text-white shadow-lg">
          {plan.button_text}
        </button>
      ) : null}
    </GlassCard>
  );
}

function HorizontalPage({ children, className = "" }) {
  return (
    <section className={cn("h-full w-[356px] shrink-0 snap-center overflow-hidden rounded-[26px] border border-white/10 bg-black/42 shadow-[0_22px_70px_rgba(0,0,0,0.42)] backdrop-blur-2xl", className)}>
      {children}
    </section>
  );
}

function TravelHorizontalDetail({ onBack, llmData, sceneKey, userContext }) {
  const [activePage, setActivePage] = useState(0);
  const hasAIPlan = Boolean(llmData?.action_plan?.items?.length);
  const pageCount = hasAIPlan ? 7 : 6;

  // 从后端 travel_overview / travel_detail 提取动态数据；无 AI 数据时保持字段为 null，由子组件决定是否隐藏
  const ov = llmData?.travel_overview || {};
  const td = llmData?.travel_detail || {};

  // 只有 AI 明确返回时才使用，否则置 null 让子组件隐藏（不显示错误默认值）
  const dest = ov.destination || td.destination || null;
  const destCity = ov.destination_city || td.destination_city || null;
  const departure = ov.departure_city || td.departure_city || null;
  const tripDays = ov.days || null;
  const tripStyle = ov.style || null;
  const ovHeadline = ov.headline || (dest ? `${dest}攻略已打包好了` : null);
  const ovSubline = ov.subline || td.summary || null;
  const transportTitle = ov.transport_title || (departure && (destCity || dest) ? `${departure}→${destCity || dest}` : null);
  const transportDuration = ov.transport_duration || null;
  const routeTitle = ov.route_title || (dest ? `${dest}游玩路线` : null);
  const routeStops = Array.isArray(ov.route_stops) && ov.route_stops.length > 0
    ? ov.route_stops.map((stop, index) => ({
        seq: String(stop?.seq || index + 1),
        name: cleanBusinessText(stop?.name),
        highlight: cleanBusinessText(stop?.highlight),
        image_search_keyword: cleanBusinessText(
          stop?.image_search_keyword,
          buildImageKeyword(destCity || dest, stop?.name, stop?.highlight || "景点")
        ),
      })).filter((stop) => stop.name)
    : null;
  const checklist = Array.isArray(ov.checklist) && ov.checklist.length > 0 ? ov.checklist : (
    Array.isArray(td.checklist_before_departure) && td.checklist_before_departure.length > 0
      ? td.checklist_before_departure : null
  );
  const packTitle = dest ? `${dest}行动包` : "旅行行动包";
  const packSubline = cleanBusinessText(ovSubline, "交通、路线、出发前清单一条龙打包完毕。");
  const heroKeyword = cleanBusinessText(ov.hero_image_search_keyword, buildImageKeyword(destCity || dest, dest, tripStyle || "城市景观"));
  const transportKeyword = cleanBusinessText(ov.transport_image_search_keyword, buildImageKeyword(departure, destCity || dest, "交通枢纽 旅途氛围"));
  const styleKeyword = cleanBusinessText(td?.styling?.image_search_keyword, buildImageKeyword(destCity || dest, dest, "旅行穿搭 街景"));
  const useLegacyTravelVisuals = shouldUseLegacyTravelVisuals(llmData, userContext);
  const inspirationFeed = buildTravelInspirationFeed(llmData, dest, destCity, tripStyle, routeStops, packSubline);
  const normalizedPlanItems = (llmData?.action_plan?.items || [])
    .map((item) => (typeof item === "string"
      ? { title: cleanBusinessText(item), desc: "" }
      : { title: cleanBusinessText(item?.title), desc: cleanBusinessText(item?.desc) }))
    .filter((item) => item.title);

  // 将 travel_detail.transport 转换为 RouteSketch 所需格式；无数据时为 null（RouteSketch 会自动隐藏）
  const routeSketchData = (() => {
    const opt = td.transport?.outbound_options?.[0];
    if (!opt) return null;
    const path = Array.isArray(opt.path) ? opt.path : [];
    if (path.length < 2) return null;
    return {
      title: departure && (destCity || dest) ? `${departure} → ${destCity || dest} 推荐路线` : opt.name || "推荐路线",
      subtitle: cleanBusinessText(Array.isArray(opt.pros) ? opt.pros.join("，") : null),
      duration: ov.transport_duration || null,
      nodes: path.map((stop, i) => ({
        name: stop,
        sub: i === 0 ? "出发地" : i === path.length - 1 ? "目的地" : "途经",
      })),
      tips: Array.isArray(opt.tips) ? opt.tips : [],
    };
  })();

  const handleScroll = (event) => {
    const { scrollLeft, clientWidth } = event.currentTarget;
    setActivePage(Math.round(scrollLeft / clientWidth));
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: "100%" }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: "100%" }}
      transition={{ duration: 0.4, type: "spring", bounce: 0.2 }}
      className="absolute inset-0 z-40 overflow-y-auto overscroll-contain px-5 pb-[116px] pt-20 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <button onClick={onBack} className="mb-5 flex w-fit items-center gap-1 rounded-full border border-white/10 bg-black/40 px-3 py-1.5 text-sm font-semibold text-white/80 backdrop-blur-md">
        <ChevronLeft className="h-4 w-4" /> 返回视频
      </button>

      <div className="mb-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-[31px] font-black leading-[1.08] text-white">{packTitle}</h1>
            <p className="mt-2 text-[13px] leading-5 text-white/62">{packSubline}</p>
          </div>
          <span className="mt-1 shrink-0 rounded-full bg-black/35 px-2.5 py-1 text-[10px] font-bold text-white/75 backdrop-blur-md">AI 生成</span>
        </div>
      </div>

      <DestinationInspirationHero
        feed={inspirationFeed}
        destination={dest}
        routeStops={routeStops}
        useLegacyTravelVisuals={useLegacyTravelVisuals}
      />

      <div
        onScroll={handleScroll}
        className="-mx-5 flex h-[568px] snap-x snap-mandatory gap-4 overflow-x-auto overflow-y-hidden px-5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {hasAIPlan ? (
          <HorizontalPage className="bg-gradient-to-br from-teal-500/20 to-cyan-500/10">
            <div className="flex h-full flex-col p-5">
              <div className="mb-4">
                <div className="text-[12px] font-bold text-cyan-100/80">Mark&Go 后端 AI</div>
                <h2 className="mt-1 text-[27px] font-black leading-tight text-white">{llmData.action_plan.title || "旅行行动清单"}</h2>
              </div>
              <div className="mb-4 rounded-2xl border border-white/5 bg-white/5 p-3 text-[12px] leading-5 text-white/62">
                已根据当前日期、位置和最近行为，从收藏夹中重组可执行计划。
              </div>
              <div className="space-y-3">
                {normalizedPlanItems.map((item, i) => (
                  <ActionTodo key={`${item.title}-${i}`} done={i === 0} title={item.title} desc={item.desc || "根据当前状态整理的行动步骤"} />
                ))}
              </div>
              {llmData.action_plan.button_text ? (
                <button className="mt-auto rounded-xl bg-teal-500 px-4 py-3 text-sm font-black text-white shadow-lg">
                  {llmData.action_plan.button_text}
                </button>
              ) : null}
            </div>
          </HorizontalPage>
        ) : null}

        <HorizontalPage className="relative bg-[#102c24]">
          {useLegacyTravelVisuals ? (
            <img src={TRAVEL_ASSETS.guide} alt={dest || "旅行封面"} className="absolute inset-0 h-full w-full object-cover object-[48%_58%] opacity-85" />
          ) : (
            <DynamicImage keyword={heroKeyword} alt={dest} overlayLabel="目的地灵感" fallbackLabel={dest || "目的地封面"} destination={dest || destCity} className="absolute inset-0 h-full w-full" />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-[#0b241d]/72 to-[#071814]" />
          <div className="relative flex h-full flex-col p-5">
            <div className="mb-4 flex items-center justify-between">
              <div className="text-[12px] font-bold text-teal-100/85">
                {departure ? `${departure}出发` : ""}{dest ? `·${dest}` : ""}
              </div>
              <span className="rounded-full bg-black/35 px-2.5 py-1 text-[10px] font-bold text-white/75">AI 生成</span>
            </div>
            <div className="mt-auto">
              <h2 className="text-[30px] font-black leading-tight text-white">{ovHeadline}</h2>
              {(dest || tripDays || tripStyle) ? (
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {dest ? <SignalStat label="目的地" value={dest} tone="text-teal-100" /> : null}
                  {tripDays ? <SignalStat label="天数" value={tripDays} tone="text-pink-100" /> : null}
                  {tripStyle ? <SignalStat label="节奏" value={tripStyle} tone="text-yellow-100" /> : null}
                </div>
              ) : null}
              {ovSubline ? (
                <div className="mt-4 rounded-2xl border border-white/10 bg-black/35 p-4 text-[14px] leading-6 text-white/86">
                  {ovSubline}
                </div>
              ) : null}
              <div className="mt-4 grid grid-cols-2 gap-3">
                <CommerceButton className="bg-[#f64a75]">团购买票</CommerceButton>
                <CommerceButton className="bg-white/16">查当日票价</CommerceButton>
              </div>
            </div>
          </div>
        </HorizontalPage>

        <HorizontalPage>
          <div className="flex h-full flex-col p-5">
            <div className="mb-4 flex items-center justify-between">
              <div>
                <div className="text-[12px] text-white/45">交通</div>
              {transportTitle ? <h2 className="mt-1 text-[25px] font-black text-white">{transportTitle}</h2> : null}
              </div>
              {transportDuration ? <span className="whitespace-nowrap rounded-full bg-teal-300/15 px-2.5 py-1 text-[10px] font-bold text-teal-100">{transportDuration}</span> : null}
            </div>
            <div className="relative mb-4 overflow-hidden rounded-2xl border border-white/10">
              {useLegacyTravelVisuals ? (
                <img src={TRAVEL_ASSETS.transport} alt="交通参考" className="h-[162px] w-full object-cover object-[58%_54%]" />
              ) : (
                <DynamicImage keyword={transportKeyword} alt="交通参考" overlayLabel="交通场景" fallbackLabel="交通参考" destination={dest || destCity} className="h-[162px] w-full" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
              {(departure || destCity || dest) ? (
                <div className="absolute bottom-3 left-3 text-[12px] font-bold text-white">
                  {[departure, destCity || dest].filter(Boolean).join("→")} 交通攻略
                </div>
              ) : null}
            </div>
            <RouteSketch routeData={routeSketchData} />
            {(departure && (dest || destCity)) ? (
              <div className="grid grid-cols-2 gap-3">
                <MiniCollectionCard title={`${departure}到${dest || destCity}交通攻略`} tag="交通" meta="优先交通" thumbSrc={useLegacyTravelVisuals ? GENERATED_ASSETS.hkCollection : undefined} crop={useLegacyTravelVisuals ? "0% 100%" : undefined} keyword={useLegacyTravelVisuals ? undefined : buildImageKeyword(departure, dest || destCity, "车站 高铁 机场")} />
                <MiniCollectionCard title={`${departure}出发换乘路线`} tag="换乘" meta="接驳方式" thumbSrc={useLegacyTravelVisuals ? GENERATED_ASSETS.hkCollection : undefined} crop={useLegacyTravelVisuals ? "0% 100%" : undefined} keyword={useLegacyTravelVisuals ? undefined : buildImageKeyword(departure, dest || destCity, "换乘 枢纽 动线")} />
              </div>
            ) : null}
            <div className="mt-auto grid grid-cols-2 gap-3">
              <CommerceButton className="bg-teal-500">打开导航</CommerceButton>
              <CommerceButton className="bg-white/16">查看交通详情</CommerceButton>
            </div>
          </div>
        </HorizontalPage>

        <HorizontalPage>
          <div className="flex h-full flex-col p-5">
            <div className="mb-3">
              <div className="text-[12px] text-white/45">路线</div>
              {routeTitle ? <h2 className="mt-1 text-[24px] font-black text-white">{routeTitle}</h2> : null}
            </div>
            {useLegacyTravelVisuals ? (
              <TravelRouteOverlay />
            ) : (
              <RouteTopology routes={routeStops} title={routeTitle} subtitle={dest ? `${dest} 的游览顺序会随节点数量自动生成，不再绑定任何固定场景底图。` : "路线图会根据节点数量自动生成。"} />
            )}
            {dest ? (
              <div className="mb-2 rounded-2xl border border-white/5 bg-white/5 p-2.5">
                <div className="text-[12px] font-bold text-white">{dest} 游玩动线</div>
                <div className="mt-1 text-[11px] leading-4 text-white/55">按推荐顺序游览核心景点，优先拍照再深度体验。</div>
              </div>
            ) : null}
            {routeStops ? (
              <div className="grid grid-cols-3 gap-1.5">
                {routeStops.map((stop) => (
                  <div key={stop.seq} className="overflow-hidden rounded-lg border border-white/5 bg-white/5">
                    <DynamicImage keyword={stop.image_search_keyword} alt={stop.name} overlayLabel={`节点 ${stop.seq}`} fallbackLabel={stop.name} destination={dest || destCity || stop.name} className="h-[72px] w-full" />
                    <div className="flex gap-1.5 p-2">
                      <div className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-teal-300/20 text-[9px] font-black text-teal-100">{stop.seq}</div>
                      <div>
                        <div className="text-[10px] font-bold leading-3 text-white">{stop.name}</div>
                        <div className="mt-0.5 line-clamp-1 text-[9px] text-white/45">{stop.highlight}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </HorizontalPage>

        <HorizontalPage>
          <div className="flex h-full flex-col p-5">
            <div className="mb-4">
              <div className="text-[12px] text-white/45">妆造</div>
              <h2 className="mt-1 text-[25px] font-black text-white">{dest} 穿搭指南</h2>
            </div>
            <div className="relative mb-4 overflow-hidden rounded-2xl border border-white/10">
              {useLegacyTravelVisuals ? (
                <img src={TRAVEL_ASSETS.outfit} alt={dest ? `${dest}穿搭` : "目的地穿搭"} className="h-[220px] w-full object-cover object-[44%_48%]" />
              ) : (
                <DynamicImage keyword={styleKeyword} alt={dest ? `${dest}穿搭` : "目的地穿搭"} overlayLabel="穿搭灵感" fallbackLabel={dest ? `${dest} 穿搭` : "目的地穿搭"} destination={dest || destCity} className="h-[220px] w-full" />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/5 to-transparent" />
              <div className="absolute bottom-3 left-3 right-3">
                <div className="text-[13px] font-black text-white">
                  {td.styling?.outfits?.[0]?.name || "出行穿搭参考"}
                </div>
                <div className="mt-1 text-[10px] text-white/60">
                  {td.styling?.makeup?.theme || "轻便出行，方便全天游览"}
                </div>
              </div>
            </div>
            {td.styling?.outfits?.length > 0 || td.styling?.makeup ? (
              <div className="grid grid-cols-2 gap-3">
                {td.styling.outfits?.[0] ? (
                  <MiniCollectionCard title={`${dest || "目的地"}${td.styling.outfits[0].name || "穿搭"}收藏`} tag="穿搭" meta={td.styling.outfits[0].items?.join("/") || ""} thumbSrc={useLegacyTravelVisuals ? GENERATED_ASSETS.hkCollection : undefined} crop={useLegacyTravelVisuals ? "100% 100%" : undefined} keyword={useLegacyTravelVisuals ? undefined : buildImageKeyword(destCity || dest, td.styling.outfits[0].name || dest, "穿搭 街拍")} />
                ) : null}
                {td.styling.makeup ? (
                  <MiniCollectionCard title={`${dest || "目的地"}${td.styling.makeup.theme || "妆容"}教程`} tag="妆容" meta={td.styling.makeup.steps?.slice(0, 2).join("/") || ""} thumbSrc={useLegacyTravelVisuals ? GENERATED_ASSETS.hkCollection : undefined} crop={useLegacyTravelVisuals ? "100% 100%" : undefined} keyword={useLegacyTravelVisuals ? undefined : buildImageKeyword(destCity || dest, td.styling.makeup.theme || dest, "妆容 旅行氛围")} />
                ) : null}
              </div>
            ) : null}
            <div className="mt-4 rounded-2xl border border-white/5 bg-white/5 p-4 text-[13px] leading-6 text-white/82">
              {td.styling?.accessories?.length > 0
                ? `随身清单：${td.styling.accessories.join("、")}`
                : "建议提前规划穿搭，方便全天拍照。"}
            </div>
            <div className="mt-auto grid grid-cols-2 gap-3">
              <CommerceButton className="bg-[#f64a75]">买同款妆品</CommerceButton>
              <CommerceButton className="bg-teal-500">买同款穿搭</CommerceButton>
            </div>
          </div>
        </HorizontalPage>

        <HorizontalPage>
          <div className="flex h-full flex-col p-5">
            <div className="mb-4">
              <div className="text-[12px] text-white/45">预订与购买</div>
              <h2 className="mt-1 text-[25px] font-black text-white">行动前一键补齐</h2>
            </div>
            <div className="space-y-3">
              {(() => {
                // 根据 AI 返回的目的地动态构建购买清单；无数据时隐藏对应条目
                const items = [];
                if (dest) {
                  items.push({ title: `${dest}门票`, desc: "比价团购 / 当日票 / 双人票", price: "查看最新票价", action: "团购买票" });
                }
                if (td.styling?.makeup?.theme || td.styling?.outfits?.length > 0) {
                  items.push({
                    title: `${dest || "目的地"}穿搭/妆容同款`,
                    desc: td.styling?.accessories?.join("、") || "出行必备",
                    price: "查看商品",
                    action: "去店铺",
                  });
                }
                if (departure && (dest || destCity)) {
                  items.push({
                    title: `${departure}→${destCity || dest} 交通`,
                    desc: td.transport?.outbound_options?.[0]?.pros?.join("，") || "查看最优出行方案",
                    price: "实时价格",
                    action: "查看路线",
                  });
                }
                if (items.length === 0) return null;
                return items.map((item) => (
                  <div key={item.title} className="rounded-2xl border border-white/8 bg-white/5 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-[14px] font-black text-white">{item.title}</div>
                        <div className="mt-1 text-[11px] leading-4 text-white/50">{item.desc}</div>
                      </div>
                      <div className="shrink-0 text-right text-[12px] font-black text-pink-200">{item.price}</div>
                    </div>
                    <button className="mt-3 w-full rounded-xl bg-white/12 py-2.5 text-[12px] font-black text-white">{item.action}</button>
                  </div>
                ));
              })()}
            </div>
            <div className="mt-auto rounded-2xl border border-teal-300/15 bg-teal-300/10 p-4 text-[12px] leading-5 text-teal-50">
              这些入口来自收藏内容里的消费意图：门票、交通、妆品、穿搭都能在抖音生态内继续转化。
            </div>
          </div>
        </HorizontalPage>

        <HorizontalPage>
          <div className="flex h-full flex-col p-5">
            <div className="mb-4">
              <div className="text-[12px] text-white/45">行动</div>
              <h2 className="mt-1 text-[25px] font-black text-white">出发前清单</h2>
            </div>
            <div className="space-y-3">
              {(checklist || [
                "确认往返交通时间",
                "保存必拍机位",
                "准备轻便补妆包",
                "提前搭配出行穿搭",
              ]).map((item, i) => (
                <ActionTodo key={`${item}-${i}`} done={i < 2} title={item} desc={dest ? `${dest} 出发前准备` : "出发前准备"} />
              ))}
            </div>
            <div className="mt-auto grid grid-cols-2 gap-3">
              <button className="rounded-xl bg-white/[0.12] px-4 py-3 text-sm font-bold text-white">收藏行动包</button>
              <button className="rounded-xl bg-[#f64a75] px-4 py-3 text-sm font-black text-white shadow-lg">生成同行版</button>
            </div>
          </div>
        </HorizontalPage>
      </div>

      <div className="mt-2 flex gap-1.5 px-1">
        {Array.from({ length: pageCount }).map((_, i) => (
          <div key={i} className={cn("h-1.5 flex-1 rounded-full transition-colors", i === activePage ? "bg-white/85" : "bg-white/18")} />
        ))}
      </div>
    </motion.div>
  );
}

const TRAVEL_ASSETS = {
  cover: "/travel-assets/hk-castle-cover.png",
  transport: "/travel-assets/hk-transport.png",
  guide: "/travel-assets/hk-castle-balloons.png",
  spots: makePoster({ title: "机位灵感", subtitle: "按目的地动态替换", badge: "Photo", colorA: "#164e63", colorB: "#083344", lines: ["不再固定港迪素材"] }),
  makeup: makePoster({ title: "妆造参考", subtitle: "跟随目的地节奏调整", badge: "Style", colorA: "#155e75", colorB: "#4c1d95", lines: ["轻便", "耐走", "好出片"] }),
  outfit: "/travel-assets/hk-outfit-makeup.png",
  parkmap: "/travel-assets/hk-park-route.png",
  preview: makePoster({ title: "出行计划", subtitle: "时间窗口与地理半径已校准", badge: "Intent Locked", colorA: "#0f766e", colorB: "#164e63", lines: ["周边游优先周边", "统一卡片与背景流"] }),
};

const GENERATED_ASSETS = {
  hkCollection: "/generated-assets/hk-disney-collection-sheet.png",
  dessertCollection: "/generated-assets/double-skin-milk-collection-sheet.png",
  doubleSkinMilkCover: "/generated-assets/double-skin-milk-feed-cover.png",
  mangoDessertCover: "/generated-assets/mango-dessert-feed-cover.png",
  salaryNegotiationCover: "/generated-assets/salary-negotiation-feed-cover.png",
};

const SCENE_CONFIGS = {
  food: {
    videoUrl: GENERATED_ASSETS.doubleSkinMilkCover,
    author: "@下班甜品雷达",
    desc: "#糖水 #水牛奶 #探店 下班后来一碗热乎乎的水牛奶双皮奶，真的很治愈...",
    gradientClass: "bg-gradient-to-r from-emerald-500/80 to-lime-400/80",
    btnColorClass: "bg-emerald-500 hover:bg-emerald-600",
    sceneTitle: "饭点·附近寻味",
    headline: "下班啦！你半年前心心念念的糖水铺就在附近",
    subline: "「水牛奶皇后糖水铺」就在附近 2 公里内，现在去不用排队，去犒劳一下自己？",
    chips: [{ icon: Clock3, text: "18:12" }, { icon: LocateFixed, text: "距收藏店铺 1.8km" }, { icon: Heart, text: "合并 2 条收藏" }],
  },
  travel: {
    videoUrl: TRAVEL_ASSETS.preview,
    backgroundImageClass: "object-cover object-center scale-100",
    backgroundOverlayClass: "bg-gradient-to-t from-black via-black/50 to-transparent",
    author: "@旅行攻略收藏夹",
    desc: "#旅行攻略 #目的地 交通、路线、穿搭一条龙打包——收藏这一条就够了。",
    gradientClass: "bg-gradient-to-r from-teal-500/80 to-cyan-400/80",
    btnColorClass: "bg-teal-500 hover:bg-teal-600",
    sceneTitle: "出行计划",
    headline: "你码过的旅行攻略已打包完毕",
    subline: "交通、路线、穿搭、出片机位，已经帮你一条龙打包完毕。来看看？",
    chips: [{ icon: CalendarDays, text: "假期规划" }, { icon: MapPin, text: "出发地待确认" }, { icon: Heart, text: "合并收藏" }],
  },
  life: {
    videoUrl: GENERATED_ASSETS.mangoDessertCover,
    author: "@周末甜品复刻",
    desc: "#固体杨枝甘露 #甜品复刻 周末不出门，把收藏夹里的夏日甜品做出来。",
    gradientClass: "bg-gradient-to-r from-orange-500/80 to-amber-400/80",
    btnColorClass: "bg-orange-500 hover:bg-orange-600",
    sceneTitle: "周末居家·厨房实战",
    headline: "既然周末在家，不如把收藏夹里的甜品做出来",
    subline: "那道「固体杨枝甘露」已经整理成复刻步骤，只需要这三种材料！",
    chips: [{ icon: Home, text: "你现在在家" }, { icon: ShoppingBag, text: "缺 2 样材料" }, { icon: Heart, text: "合并 3 条收藏" }],
  },
  growth: {
    videoUrl: GENERATED_ASSETS.salaryNegotiationCover,
    author: "@职场进阶指南",
    desc: "#面试谈薪 #职场干货 面试最后怎么谈薪，既不尴尬又能争取到位？",
    gradientClass: "bg-gradient-to-r from-indigo-500/80 to-blue-400/80",
    btnColorClass: "bg-indigo-500 hover:bg-indigo-600",
    sceneTitle: "睡前·轻量提升",
    headline: "夜深了，要不要看看你上个月码过的谈薪技巧",
    subline: "那期「面试高效谈薪技巧」已整理成 5 分钟速读，看完再睡，今天也不算虚度~",
    chips: [{ icon: Clock3, text: "工作日 23:31" }, { icon: Brain, text: "5 分钟速读" }, { icon: Heart, text: "合并 5 条收藏" }],
  }
};

function getSceneConfig(sceneKey, aiData, userContext) {
  const resolvedSceneKey = normalizeSceneKey(sceneKey) || "travel";
  if (resolvedSceneKey !== "travel") {
    return SCENE_CONFIGS[resolvedSceneKey] || SCENE_CONFIGS.travel;
  }

  if (shouldUseLegacyTravelVisuals(aiData, userContext)) {
    return {
      ...SCENE_CONFIGS.travel,
      videoUrl: HK_DISNEY_CASTLE_BG,
      backgroundImageClass: "object-cover object-[58%_34%] scale-[1.16]",
      backgroundOverlayClass: "bg-[linear-gradient(to_bottom,rgba(8,12,18,0.12),rgba(8,12,18,0.28)_34%,rgba(0,0,0,0.36)_58%,rgba(0,0,0,0.88)_100%)]",
      sceneTitle: isHongKongDisneyScenario(aiData, userContext) ? "五一·港迪出逃" : SCENE_CONFIGS.travel.sceneTitle,
      headline: aiData?.card_copy || (isHongKongDisneyScenario(aiData, userContext) ? "你码过的港迪攻略已打包完毕" : SCENE_CONFIGS.travel.headline),
      subline: cleanBusinessText(
        aiData?.travel_overview?.subline,
        isHongKongDisneyScenario(aiData, userContext)
          ? "城堡机位、入园路线、穿搭和拍照节奏都已整理好，刷到这里就可以直接出发。"
          : SCENE_CONFIGS.travel.subline
      ),
    };
  }

  const travelOverview = aiData?.travel_overview;
  if (!travelOverview?.destination) {
    return SCENE_CONFIGS.travel;
  }

  return {
    ...SCENE_CONFIGS.travel,
    videoUrl: makePoster({
      title: travelOverview.destination,
      subtitle: travelOverview.subline || "当前目的地已按你的时间窗口与地理半径收束",
      badge: travelOverview.departure_city ? `${travelOverview.departure_city}出发` : "Travel",
      colorA: "#0f766e",
      colorB: "#164e63",
      lines: [travelOverview.trip_type || "旅行行动包", travelOverview.route_title || "路线已整理", travelOverview.transport_title || "交通已校准"].filter(Boolean).slice(0, 3),
    }),
  };
}

const SCENE_CONTEXTS = {
  food: {
    current_time: "18:20",
    day_type: "Friday",
    location_status: "公司楼下地铁站，距离水牛奶皇后糖水铺约 1.2km",
    recent_behavior: "刚才搜索了附近好吃的，并在一个甜品探店视频停留了2分钟。"
  },
  travel: {
    current_time: "09:00",
    day_type: "Saturday",
    location_status: "深圳",
    recent_behavior: "点赞了一篇名为五一去香港迪士尼的图文笔记，并连续浏览了旅行穿搭和路线攻略。"
  },
  life: {
    current_time: "11:00",
    day_type: "Sunday",
    location_status: "小区内，周末在家",
    recent_behavior: "在生鲜超市小程序里逛了5分钟，随后切回短视频继续看甜品复刻教程。"
  },
  growth: {
    current_time: "23:30",
    day_type: "Tuesday",
    location_status: "家里卧室，准备睡前放松",
    recent_behavior: "过去40分钟连续高频上滑，看完了5个搞笑解压视频，同时收藏过职场谈薪内容。"
  }
};

function inferSceneKeyFromContext(context) {
  const text = `${context.current_time || ""} ${context.current_date || ""} ${context.day_type || ""} ${context.date_kind || ""} ${context.location_status || ""} ${context.recent_behavior || ""}`.toLowerCase();
  const hour = Number.parseInt(String(context.current_time || "").split(":")[0], 10);
  const isMorning = Number.isFinite(hour) && hour < 12;
  const isEvening = Number.isFinite(hour) && hour >= 17;
  const isWeekend = /saturday|sunday|weekend|周末/.test(text) || context.date_kind === "weekend";

  if (FRONTEND_TRAVEL_RE.test(text) && (isWeekend || /周边|周末|路线|攻略|景点|目的地|citywalk/.test(text))) return "travel";
  if (/做饭|生鲜|食材|复刻|教程|周末在家|小程序|购物车|杨枝甘露/.test(text)) return "life";
  if (/甜品|探店|糖水|双皮奶|好吃|附近|美食|餐厅/.test(text) && (isEvening || /下班|晚饭|晚餐|夜宵/.test(text))) return "food";
  if (/职场|谈薪|面试|焦虑|搞笑|解压|睡前|高频上滑|收藏/.test(text)) return "growth";
  if (isWeekend && isMorning && /周边|周末|攻略|路线|拍照|出片/.test(text)) return "travel";
  return "";
}

async function buildSceneContext(sceneKey, signal, overrideContext) {
  const preset = overrideContext || SCENE_CONTEXTS[sceneKey] || SCENE_CONTEXTS.food;
  const currentDate = preset.current_date || nextDateForWeekdayEn(preset.day_type, new Date());
  const fallbackWeekday = computeWeekdayMeta(currentDate);
  const fallbackMeta = {
    current_date: currentDate,
    day_type: fallbackWeekday.weekdayEn,
    date_kind: computeFallbackDateKind(currentDate),
    is_holiday: false,
    holiday_name: ""
  };

  try {
    const response = await fetch(`${API_BASE_URL}/api/date_meta?date=${encodeURIComponent(currentDate)}`, { signal });
    if (!response.ok) throw new Error("date_meta_bad_status");
    const meta = await response.json();
    return {
      ...preset,
      current_date: currentDate,
      day_type: meta.weekday_en || fallbackMeta.day_type,
      date_kind: meta.date_kind || fallbackMeta.date_kind,
      is_holiday: Boolean(meta.is_holiday),
      holiday_name: meta.holiday_name || ""
    };
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    return { ...preset, ...fallbackMeta };
  }
}

const MOCK_VIDEO_GROUPS = {
  1: [
    { src: "/video-feed/1-1.jpg", author: "@深圳甜品探店", desc: "#深圳探店 #甜品 收藏夹里的下班甜品灵感" },
  ],
  2: [
    { src: "/video-feed/2-1.jpg", author: "@周末出逃计划", desc: "#拍照 #出游 周末想找一个能出片的地方" },
    { src: "/video-feed/2-2.jpg", author: "@旅行穿搭收藏夹", desc: "#穿搭 #拍照氛围 假期前先码住" },
    { src: "/video-feed/2-3.jpg", author: "@目的地灵感", desc: "#旅游攻略 #自然风光 先收藏，周末再安排" },
    { src: "/video-feed/2-4.jpg", author: "@攻略备忘录", desc: "#路线 #旅行计划 收藏夹里的攻略越来越多了" },
  ],
  3: [
    { src: "/video-feed/3-1.jpg", author: "@周末在家玩什么", desc: "#火锅 #食材清单 周末在家也要吃点好的" },
    { src: "/video-feed/3-2.jpg", author: "@毛茸茸日常", desc: "#生活记录 #治愈 今天也被可爱拯救" },
  ],
  4: [
    { src: "/video-feed/4-1.jpg", author: "@职场自救指南", desc: "#面试 #谈薪 被问期望薪资应该怎么答" },
    { src: "/video-feed/4-2.jpg", author: "@睡前拉伸", desc: "#自律 #轻运动 睡前 5 分钟放松一下" },
    { src: "/video-feed/4-3.jpg", author: "@表达训练营", desc: "#职场沟通 #面试技巧 收藏起来慢慢看" },
  ],
};

const SCENE_FEED_GROUPS = {
  food: MOCK_VIDEO_GROUPS[1],
  travel: MOCK_VIDEO_GROUPS[2],
  life: MOCK_VIDEO_GROUPS[3],
  growth: MOCK_VIDEO_GROUPS[4],
};

function buildFeedItems(sceneKey) {
  const resolvedSceneKey = normalizeSceneKey(sceneKey) || "travel";
  return [
    ...(SCENE_FEED_GROUPS[resolvedSceneKey] || SCENE_FEED_GROUPS.travel).map((item, index) => ({
      type: "mock",
      id: `${resolvedSceneKey}-mock-${index}`,
      ...item,
    })),
    { type: "trigger", id: `${resolvedSceneKey}-trigger` },
  ];
}

function MockVideoRenderer({ item }) {
  return (
    <div className="absolute inset-0 bg-black">
      <img src={item.src} alt={item.desc} className="h-full w-full object-cover" />
    </div>
  );
}

function SceneRenderer({ sceneKey, userContext, externalAiState, onDetailChange }) {
  const [showDetail, setShowDetail] = useState(false);
  const [aiState, setAiState] = useState({ loading: true, data: null, error: "" });
  const displayedAiState = externalAiState || aiState;
  const config = getSceneConfig(sceneKey, displayedAiState?.data, userContext);

  useEffect(() => {
    if (externalAiState) return;
    const controller = new AbortController();
    setAiState({ loading: true, data: null, error: "" });

    async function triggerBackendAI() {
      try {
        const context = await buildSceneContext(sceneKey, controller.signal, userContext);
        const response = await fetch(`${API_BASE_URL}/api/trigger_echo`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(context),
          signal: controller.signal
        });
        if (!response.ok) throw new Error("trigger_echo_bad_status");
        const data = await response.json();
        setAiState({ loading: false, data, error: "" });
      } catch (error) {
        if (error?.name === "AbortError") return;
        console.error("Mark&Go backend request failed:", error);
        setAiState({ loading: false, data: null, error: "backend_unavailable" });
      }
    }

    triggerBackendAI();
    return () => controller.abort();
  }, [sceneKey, userContext, externalAiState]);

  const openDetail = () => {
    setShowDetail(true);
    onDetailChange?.(true);
  };

  const closeDetail = () => {
    setShowDetail(false);
    onDetailChange?.(false);
  };

  return (
    <DouyinVideoFeed
      videoUrl={config.videoUrl}
      author={config.author}
      desc={config.desc}
      isBlurred={showDetail}
      backgroundImageClass={config.backgroundImageClass}
      backgroundOverlayClass={config.backgroundOverlayClass}
    >
      <AnimatePresence>
        {!showDetail && <WakeupCard key="card" config={config} aiState={displayedAiState} onDetails={openDetail} />}
      </AnimatePresence>

      <AnimatePresence>
        {showDetail && sceneKey === "food" && (
          <DetailContainer key="detail" onBack={closeDetail} title="水牛奶皇后糖水铺行动包" desc="已从你的收藏夹中整合 2 条探店内容，提炼出最适合下班后的到店方案。">
            <AIActionPlanCard llmData={displayedAiState.data} />
            <GlassCard title="下班甜品行动卡" right={<span className="rounded-full bg-emerald-400/20 px-2 py-1 text-xs font-bold text-emerald-400">AI 生成</span>}>
              <div className="mb-5 grid grid-cols-3 gap-3 text-center">
                {[["预计到店", "18:35"], ["当前排队", "免排队"], ["距你", "1.8km"]].map(([k, v]) => (
                  <div key={k} className="rounded-2xl border border-white/10 bg-white/5 px-2 py-3">
                    <div className="text-[11px] text-white/60">{k}</div>
                    <div className="mt-1 text-lg font-bold text-white">{v}</div>
                  </div>
                ))}
              </div>
              <div className="space-y-3">
                {[
                  "推荐先点「水牛奶双皮奶」和「姜撞奶」。",
                  "现在到店不用排队，适合下班后顺路犒劳自己。",
                ].map((text) => (
                  <div key={text} className="flex gap-2.5 text-[14px] text-white/90">
                    <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-emerald-400" /> <span>{text}</span>
                  </div>
                ))}
              </div>
              <div className="mt-6 flex gap-2.5">
                <button className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
                  <MapPin className="h-5 w-5" />
                </button>
                <button className="flex flex-1 items-center justify-center rounded-xl bg-white/15 px-3 py-3 text-sm font-semibold text-white">排队取号</button>
                <button className="flex flex-[1.25] items-center justify-center rounded-xl bg-[#f64a75] px-3 py-3 text-sm font-bold text-white shadow-lg">查看优惠团购</button>
              </div>
            </GlassCard>
            <GlassCard title="收藏来源">
              <div className="grid grid-cols-2 gap-3">
                <MiniCollectionCard title="水牛奶皇后糖水铺｜双皮奶必点" tag="探店视频" meta="24w赞" thumbSrc={GENERATED_ASSETS.dessertCollection} crop="0% 0%" />
                <MiniCollectionCard title="下班后不用排队的糖水铺" tag="本地生活" meta="离你 1.8km" thumbSrc={GENERATED_ASSETS.dessertCollection} crop="100% 0%" />
                <MiniCollectionCard title="水牛奶双皮奶到底怎么选" tag="甜品攻略" meta="口感/热度" thumbSrc={GENERATED_ASSETS.dessertCollection} crop="0% 100%" />
                <MiniCollectionCard title="姜汁双皮奶和杨枝甘露合集" tag="收藏来源" meta="3 条视频合成" thumbSrc={GENERATED_ASSETS.dessertCollection} crop="100% 100%" />
              </div>
            </GlassCard>
          </DetailContainer>
        )}

        {showDetail && sceneKey === "travel" && (
          <TravelHorizontalDetail key="detail" onBack={closeDetail} llmData={displayedAiState.data} sceneKey={sceneKey} userContext={userContext} />
        )}

        {showDetail && sceneKey === "life" && (
          <DetailContainer key="detail" onBack={closeDetail} title="固体杨枝甘露复刻" desc="收藏夹里的甜品教程已整理成周末可执行版本。">
            <AIActionPlanCard llmData={displayedAiState.data} />
            <GlassCard title="可勾选材料清单" right={<ShoppingBag className="h-4 w-4 text-white/60" />}>
              <div className="space-y-2.5">
                {[
                  "熟芒果 2 个",
                  "西柚半个",
                  "椰浆 150ml",
                  "牛奶 120ml",
                  "白凉粉 25g",
                  "细砂糖 15g",
                ].map((item, i) => (
                  <label key={item} className="flex items-center gap-3 rounded-xl border border-white/5 bg-white/5 p-3 text-sm text-white/90">
                    <span className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-md border", i < 2 ? "border-orange-300 bg-orange-300 text-black" : "border-white/25 bg-black/20 text-transparent")}>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </span>
                    <span className="font-medium">{item}</span>
                  </label>
                ))}
              </div>
              <button className="mt-4 w-full rounded-xl bg-orange-500 py-3 text-sm font-bold text-white shadow-lg">AI 一键识别缺失材料并加入购物车</button>
              <div className="mt-3 rounded-2xl border border-orange-300/15 bg-orange-300/10 p-3 text-[12px] leading-5 text-orange-50/80">
                根据你的勾选状态，AI 会自动识别还没准备的材料，并按份量加入购物车下单。
              </div>
            </GlassCard>
            <GlassCard title="复刻步骤">
              <div className="space-y-3 text-[14px] leading-6 text-white/82">
                {[
                  ["处理芒果", "取一个芒果切丁备用，另一个芒果打成泥；想要口感更细，可以过筛一次，颜色会更干净。"],
                  ["煮椰奶底", "小锅倒入椰浆、牛奶、细砂糖和白凉粉，小火加热并持续搅拌，看到微微冒泡后再煮 30 秒。"],
                  ["混合定型", "关火后倒入芒果泥搅匀，趁热倒入浅盘或模具，轻震两下把气泡震掉。"],
                  ["冷藏切块", "放凉后冷藏 1 小时以上，凝固后切成小方块；刀口沾水会更好切。"],
                  ["装盘收尾", "表面铺芒果丁和西柚粒，喜欢更浓郁可以再淋一点椰浆，冷藏后口感更像固体杨枝甘露。"],
                ].map(([title, desc], i) => (
                  <div key={title} className="flex gap-3 rounded-xl border border-white/5 bg-white/5 p-3">
                    <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-orange-400/20 text-xs font-black text-orange-200">{i + 1}</div>
                    <div>
                      <div className="font-bold text-white">{title}</div>
                      <div className="mt-1 text-[13px] leading-6 text-white/62">{desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </GlassCard>
            <GlassCard title="收藏视频来源">
              <div className="grid grid-cols-2 gap-3">
                <MiniCollectionCard title="固体杨枝甘露一次成功教程" tag="甜品复刻" meta="白凉粉比例" thumbSrc="https://images.unsplash.com/photo-1627308595229-7830a5c91f9f?q=80&w=1200&auto=format&fit=crop" />
                <MiniCollectionCard title="芒果甜品不用烤箱也能做" tag="周末在家" meta="冷藏定型" thumbSrc="https://images.unsplash.com/photo-1505253716362-afaea1d3d1af?q=80&w=1200&auto=format&fit=crop" />
                <MiniCollectionCard title="杨枝甘露口感怎么调更浓" tag="技巧" meta="椰浆/牛奶" thumbSrc="https://images.unsplash.com/photo-1546173159-315724a31696?q=80&w=1200&auto=format&fit=crop" />
                <MiniCollectionCard title="夏日芒果西柚甜品合集" tag="收藏来源" meta="3 条视频合成" thumbSrc="https://images.unsplash.com/photo-1551024506-0bccd828d307?q=80&w=1200&auto=format&fit=crop" />
              </div>
            </GlassCard>
          </DetailContainer>
        )}

        {showDetail && sceneKey === "growth" && (
          <DetailContainer key="detail" onBack={closeDetail} title="面试高效谈薪技巧" desc="基于你上个月码过的职场视频，提炼成睡前 5 分钟速读版。">
            <AIActionPlanCard llmData={displayedAiState.data} />
            <GlassCard title="谈薪法则">
              <div className="space-y-4">
                {[
                  { t: "先确认范围", d: "不要一上来报数字，先确认岗位职责、绩效口径和薪资结构。" },
                  { t: "给出区间", d: "用区间表达预期，把底线藏在区间下沿，把目标放在中位以上。" },
                  { t: "把诉求翻译成价值", d: "别只说想要多少，补一句你能解决什么问题、带来什么结果。" },
                ].map((item) => (
                  <div key={item.t} className="rounded-xl border border-white/5 bg-white/5 p-4">
                    <div className="mb-1 text-[13px] font-bold text-indigo-300">{item.t}</div>
                    <div className="text-[14px] leading-relaxed text-white/90">{item.d}</div>
                  </div>
                ))}
              </div>
            </GlassCard>
            <GlassCard title="收藏视频来源">
              <div className="grid grid-cols-2 gap-3">
                <MiniCollectionCard title="面试最后怎么谈薪不吃亏" tag="面试谈薪" meta="收藏于上个月" thumbSrc={GENERATED_ASSETS.salaryNegotiationCover} />
                <MiniCollectionCard title="HR 问期望薪资怎么回答" tag="表达模板" meta="5 分钟速读" thumbSrc={GENERATED_ASSETS.salaryNegotiationCover} />
                <MiniCollectionCard title="谈薪区间怎么报更稳" tag="职场干货" meta="区间/底线" thumbSrc={GENERATED_ASSETS.salaryNegotiationCover} />
                <MiniCollectionCard title="入职前薪资结构必问清单" tag="避坑清单" meta="绩效/年终/补贴" thumbSrc={GENERATED_ASSETS.salaryNegotiationCover} />
              </div>
            </GlassCard>
          </DetailContainer>
        )}
      </AnimatePresence>
    </DouyinVideoFeed>
  );
}

const SIMULATOR_PRESETS = {
  travel: { label: "出行意图", data: SCENE_CONTEXTS.travel },
  food: { label: "下班探店", data: SCENE_CONTEXTS.food },
  life: { label: "周末居家", data: SCENE_CONTEXTS.life },
  growth: { label: "睡前焦虑", data: SCENE_CONTEXTS.growth },
};

function createInitialSimulatorState() {
  const preset = SCENE_CONTEXTS.travel;
  const currentDate = nextDateForWeekdayEn(preset.day_type, new Date());
  return {
    ...preset,
    current_date: currentDate,
    day_type: computeWeekdayMeta(currentDate).weekdayEn,
    date_kind: computeFallbackDateKind(currentDate),
    is_holiday: false,
    holiday_name: ""
  };
}

function SimulatorPanel({ formData, draftMode, activeFeedIndex, feedItems, aiState, confirmedSceneKey, onChange, onPreset, onCustom, onConfirm, onResetFeed }) {
  const triggerIndex = feedItems.findIndex((item) => item.type === "trigger");
  const remaining = Math.max(triggerIndex - activeFeedIndex, 0);
  const draftLabel = draftMode === "custom" ? "自由检测" : SIMULATOR_PRESETS[draftMode]?.label || "自由检测";
  const confirmedLabel = aiState?.data?.intent_label || (confirmedSceneKey ? SIMULATOR_PRESETS[confirmedSceneKey]?.label : "");
  const aiStatusText = aiState.loading
    ? "大模型正在思考..."
    : aiState.data
      ? `已生成：${confirmedLabel || "自由检测结果"}`
      : "尚未确认状态";

  return (
    <div className="w-full max-w-[360px] rounded-[32px] border border-white/10 bg-black/42 p-5 text-white shadow-[0_24px_80px_rgba(0,0,0,0.4)] backdrop-blur-2xl">
      <div className="mb-5">
        <div className="text-[12px] font-black uppercase tracking-[0.28em] text-cyan-100/60">Mark&Go Simulator</div>
        <h2 className="mt-2 text-[28px] font-black leading-tight">用户当前状态模拟器</h2>
        <p className="mt-2 text-[13px] leading-5 text-white/58">先设置状态，再下滑视频流。到达 AI 触发点后，只会弹出一个匹配场景。</p>
      </div>

      <div className="mb-5 grid grid-cols-2 gap-2">
        <button
          onClick={onCustom}
          className={cn("rounded-2xl border px-3 py-2.5 text-[12px] font-black transition", draftMode === "custom" ? "border-cyan-200/40 bg-cyan-300/18 text-cyan-50" : "border-white/8 bg-white/7 text-white/72 hover:bg-white/12")}
        >
          自由检测
        </button>
        {Object.entries(SIMULATOR_PRESETS).map(([key, preset]) => (
          <button
            key={key}
            onClick={() => onPreset(key)}
            className={cn("rounded-2xl border px-3 py-2.5 text-[12px] font-black transition", key === draftMode ? "border-cyan-200/40 bg-cyan-300/18 text-cyan-50" : "border-white/8 bg-white/7 text-white/72 hover:bg-white/12")}
          >
            {preset.label}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-white/55">时间</span>
            <input name="current_time" value={formData.current_time} onChange={onChange} className="w-full rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-sm text-white outline-none focus:border-cyan-300/60" />
          </label>
          <label className="block">
            <span className="mb-1 block text-[11px] font-bold text-white/55">日期</span>
            <input type="date" name="current_date" value={formData.current_date} onChange={onChange} className="w-full rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-sm text-white outline-none focus:border-cyan-300/60" />
          </label>
        </div>

        <label className="block">
          <span className="mb-1 block text-[11px] font-bold text-white/55">位置状态</span>
          <input name="location_status" value={formData.location_status} onChange={onChange} className="w-full rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-sm text-white outline-none focus:border-cyan-300/60" />
        </label>

        <label className="block">
          <span className="mb-1 block text-[11px] font-bold text-white/55">最近交互行为</span>
          <textarea name="recent_behavior" value={formData.recent_behavior} onChange={onChange} rows="4" className="w-full resize-none rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-sm leading-5 text-white outline-none focus:border-cyan-300/60" />
        </label>
      </div>

      <button
        onClick={onConfirm}
        disabled={aiState.loading}
        className="mt-5 w-full rounded-2xl bg-gradient-to-r from-cyan-400 to-teal-400 px-4 py-3.5 text-[14px] font-black text-slate-950 shadow-[0_12px_36px_rgba(45,212,191,0.22)] transition active:scale-[0.98] disabled:cursor-wait disabled:opacity-70"
      >
        {aiState.loading ? "Mark&Go 思考中..." : "确认状态，让大模型开始思考"}
      </button>

      <div className="mt-5 rounded-2xl border border-cyan-200/12 bg-cyan-300/10 p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-[11px] font-bold text-cyan-100/60">当前输入模式</div>
            <div className="mt-1 text-[18px] font-black text-cyan-50">{draftLabel}</div>
          </div>
          <button onClick={onResetFeed} className="rounded-xl bg-white/12 px-3 py-2 text-[12px] font-black text-white">回到开头</button>
        </div>
        <div className="mt-3 text-[12px] leading-5 text-white/60">
          <div className="mb-1 font-bold text-cyan-100/80">{aiStatusText}</div>
          {remaining > 0 ? `继续下滑 ${remaining} 条视频后触发 AI 唤醒。` : "当前已到触发点，会展示匹配场景和真实后端 AI 返回。"}
        </div>
      </div>
    </div>
  );
}

function PendingConfirmationRenderer({ item }) {
  return (
    <div className="absolute inset-0 overflow-hidden bg-black">
      <img src={item?.src || "/video-feed/4-2.jpg"} alt="等待确认状态" className="h-full w-full object-cover opacity-60 blur-[2px]" />
      <div className="absolute inset-0 bg-gradient-to-t from-black via-black/65 to-black/15" />
      <div className="absolute bottom-[210px] left-5 right-5 rounded-[28px] border border-cyan-200/15 bg-black/68 p-6 text-white shadow-[0_25px_60px_rgba(0,0,0,0.6)] backdrop-blur-2xl">
        <div className="mb-3 inline-flex rounded-full bg-cyan-300/14 px-3 py-1 text-[11px] font-black text-cyan-100">待确认</div>
        <h1 className="text-[25px] font-black leading-tight">先在左侧确认状态，Mark&Go 才会触发场景</h1>
        <p className="mt-3 text-[14px] leading-6 text-white/66">
          自由输入不会实时跳转到任何预设。点击“确认状态，让大模型开始思考”后，再刷到这里就会展示那次确认后的卡片。
        </p>
      </div>
    </div>
  );
}

export default function CyberEchoReferenceAlignedPrototype() {
  const [activeFeedIndex, setActiveFeedIndex] = useState(0);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [formData, setFormData] = useState(createInitialSimulatorState);
  const [draftMode, setDraftMode] = useState("travel");
  const [confirmedContext, setConfirmedContext] = useState(null);
  const [confirmedSceneKey, setConfirmedSceneKey] = useState("");
  const [confirmedAiState, setConfirmedAiState] = useState({ loading: false, data: null, error: "not_confirmed" });
  const aiRequestRef = useRef(null);
  const touchStartY = useRef(null);
  const lastSwitchAt = useRef(0);
  const matchedSceneKey = normalizeSceneKey(inferSceneKeyFromContext(formData)) || (draftMode !== "custom" ? normalizeSceneKey(draftMode) : "");
  const resolvedConfirmedSceneKey = normalizeSceneKey(confirmedAiState.data?.intent_key) || normalizeSceneKey(confirmedSceneKey);
  const currentIntentKey = resolvedConfirmedSceneKey || matchedSceneKey || "travel";
  const currentFeedItems = buildFeedItems(currentIntentKey);
  const activeFeedItem = currentFeedItems[activeFeedIndex] || currentFeedItems[0];
  const hasConfirmedState = Boolean(resolvedConfirmedSceneKey);
  const triggerSceneKey = resolvedConfirmedSceneKey || currentIntentKey;
  const triggerContext = confirmedContext || formData;

  useEffect(() => {
    setActiveFeedIndex(0);
    setIsDetailOpen(false);
  }, [currentIntentKey]);

  useEffect(() => {
    if (activeFeedIndex < currentFeedItems.length) return;
    setActiveFeedIndex(Math.max(currentFeedItems.length - 1, 0));
  }, [activeFeedIndex, currentFeedItems.length]);

  const handleSimulatorChange = (event) => {
    const { name, value } = event.target;
    aiRequestRef.current?.abort();
    setDraftMode("custom");
    setFormData((current) => {
      if (name === "current_date") {
        const weekday = computeWeekdayMeta(value);
        return {
          ...current,
          current_date: value,
          day_type: weekday.weekdayEn,
          date_kind: computeFallbackDateKind(value),
          is_holiday: false,
          holiday_name: ""
        };
      }
      return { ...current, [name]: value };
    });
    setConfirmedAiState({ loading: false, data: null, error: "needs_confirm" });
    setConfirmedSceneKey("");
    setConfirmedContext(null);
  };

  const loadSimulatorPreset = (presetKey) => {
    aiRequestRef.current?.abort();
    setDraftMode(presetKey);
    const preset = SIMULATOR_PRESETS[presetKey]?.data || SCENE_CONTEXTS.travel;
    const currentDate = preset.current_date || nextDateForWeekdayEn(preset.day_type, new Date());
    setFormData({
      ...preset,
      current_date: currentDate,
      day_type: computeWeekdayMeta(currentDate).weekdayEn,
      date_kind: computeFallbackDateKind(currentDate),
      is_holiday: false,
      holiday_name: ""
    });
    setIsDetailOpen(false);
    setConfirmedAiState({ loading: false, data: null, error: "needs_confirm" });
    setConfirmedSceneKey("");
    setConfirmedContext(null);
  };

  const switchToCustomMode = () => {
    aiRequestRef.current?.abort();
    setDraftMode("custom");
    setConfirmedAiState({ loading: false, data: null, error: "needs_confirm" });
    setConfirmedSceneKey("");
    setConfirmedContext(null);
    setIsDetailOpen(false);
  };

  const confirmSimulatorState = async () => {
    aiRequestRef.current?.abort();
    const controller = new AbortController();
    aiRequestRef.current = controller;
    const sceneKey = normalizeSceneKey(inferSceneKeyFromContext(formData)) || normalizeSceneKey(draftMode) || "travel";

    setConfirmedSceneKey(sceneKey);
    setConfirmedContext(formData);
    setConfirmedAiState({ loading: true, data: null, error: "" });

    try {
      const context = await buildSceneContext(sceneKey, controller.signal, formData);
      setConfirmedContext(context);
      const response = await fetch(`${API_BASE_URL}/api/trigger_echo`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(context),
        signal: controller.signal
      });
      if (!response.ok) throw new Error("trigger_echo_bad_status");
      const data = await response.json();
      const resolvedSceneKey = deriveIntentKeyFromResponse(data, context) || sceneKey;
      setConfirmedSceneKey(resolvedSceneKey);
      setConfirmedAiState({ loading: false, data: { ...data, intent_key: resolvedSceneKey, intent_label: data?.intent_label || INTENT_LABELS[resolvedSceneKey] }, error: "" });
    } catch (error) {
      if (error?.name === "AbortError") return;
      console.error("Mark&Go confirm request failed:", error);
      setConfirmedAiState({ loading: false, data: null, error: "backend_unavailable" });
    }
  };

  useEffect(() => () => aiRequestRef.current?.abort(), []);

  const switchScene = (direction) => {
    const now = Date.now();
    if (now - lastSwitchAt.current < 650) return;
    lastSwitchAt.current = now;
    setActiveFeedIndex((currentIndex) => {
      const nextIndex = (currentIndex + direction + currentFeedItems.length) % currentFeedItems.length;
      setIsDetailOpen(false);
      return nextIndex;
    });
  };

  const handleWheel = (event) => {
    if (isDetailOpen) return;
    if (Math.abs(event.deltaY) < 35 || Math.abs(event.deltaY) < Math.abs(event.deltaX)) return;
    switchScene(event.deltaY > 0 ? 1 : -1);
  };

  const handleTouchStart = (event) => {
    if (isDetailOpen) return;
    touchStartY.current = event.touches[0].clientY;
  };

  const handleTouchEnd = (event) => {
    if (isDetailOpen) return;
    if (touchStartY.current === null) return;
    const deltaY = touchStartY.current - event.changedTouches[0].clientY;
    touchStartY.current = null;
    if (Math.abs(deltaY) < 50) return;
    switchScene(deltaY > 0 ? 1 : -1);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_28%_18%,rgba(20,184,166,0.22),transparent_28%),radial-gradient(circle_at_78%_78%,rgba(246,74,117,0.16),transparent_30%),#111] px-4 py-8 font-sans text-white">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-center gap-8 lg:flex-row">
        <SimulatorPanel
          formData={formData}
          draftMode={draftMode}
          activeFeedIndex={activeFeedIndex}
          feedItems={currentFeedItems}
          aiState={confirmedAiState}
          confirmedSceneKey={resolvedConfirmedSceneKey}
          onChange={handleSimulatorChange}
          onPreset={loadSimulatorPreset}
          onCustom={switchToCustomMode}
          onConfirm={confirmSimulatorState}
          onResetFeed={() => {
            setActiveFeedIndex(0);
            setIsDetailOpen(false);
          }}
        />
        <div className="relative shrink-0 rounded-[48px] border-[10px] border-[#222] bg-black p-[6px] shadow-[0_40px_120px_rgba(0,0,0,0.8)]">
          <div className="absolute left-1/2 top-[12px] z-50 h-[32px] w-[110px] -translate-x-1/2 rounded-full bg-black" />
          <div
            className="relative h-[860px] w-[416px] overflow-hidden rounded-[38px] bg-black"
            onWheel={handleWheel}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          >
            <TopBar />

            <AnimatePresence mode="wait">
              <motion.div
                key={activeFeedItem.id}
                initial={{ opacity: 0, y: 34 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -34 }}
                transition={{ duration: 0.28 }}
                className="absolute inset-0"
              >
                {activeFeedItem.type === "trigger" && hasConfirmedState ? (
                  <SceneRenderer sceneKey={triggerSceneKey} userContext={triggerContext} externalAiState={confirmedAiState} onDetailChange={setIsDetailOpen} />
                ) : activeFeedItem.type === "trigger" ? (
                  <PendingConfirmationRenderer item={currentFeedItems[Math.max(activeFeedIndex - 1, 0)]} />
                ) : (
                  <MockVideoRenderer item={activeFeedItem} />
                )}
              </motion.div>
            </AnimatePresence>

            <BottomBar />
          </div>
        </div>
      </div>
    </div>
  );
}
