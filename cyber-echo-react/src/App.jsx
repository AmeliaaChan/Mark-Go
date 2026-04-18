// import React, { useState } from "react";
// import { AnimatePresence, motion } from "framer-motion";
// import { ArrowRight, Sparkles, LocateFixed, Clock3, ChevronLeft, CheckCircle2, Navigation } from "lucide-react";

// // === 样式工具 ===
// function cn(...classes) { return classes.filter(Boolean).join(" "); }

// function GlassCard({ title, right, children, className = "" }) {
//   return (
//     <div className={cn("overflow-hidden rounded-[26px] border border-white/10 bg-black/40 shadow-[0_20px_60px_rgba(0,0,0,0.4)] backdrop-blur-2xl", className)}>
//       {(title || right) && (
//         <div className="flex items-center justify-between border-b border-white/5 bg-white/5 px-6 py-4">
//           <div className="text-[15px] font-semibold text-white">{title}</div>
//           {right}
//         </div>
//       )}
//       <div className="px-6 py-5">{children}</div>
//     </div>
//   );
// }

// function Chip({ icon: Icon, children }) {
//   return (
//     <div className="inline-flex whitespace-nowrap items-center gap-1.5 rounded-full border border-white/5 bg-white/10 px-3 py-1.5 text-[11px] text-white/90 backdrop-blur-md">
//       {Icon && <Icon className="h-3.5 w-3.5" />}
//       <span>{children}</span>
//     </div>
//   );
// }

// // === 唤醒卡片 ===
// function WakeupCard({ isLoading, llmData, userInput, onDetails }) {
//   const isTriggered = llmData?.trigger;

//   return (
//     <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} className="absolute bottom-[100px] left-5 right-5 z-30">
//       <div className="overflow-hidden rounded-[26px] border border-white/15 bg-black/65 shadow-[0_25px_60px_rgba(0,0,0,0.6)] backdrop-blur-3xl">
//         <div className={cn("px-6 py-4 transition-colors", isTriggered ? "bg-gradient-to-r from-blue-600/80 to-purple-600/80" : "bg-gradient-to-r from-gray-600/80 to-zinc-600/80")}>
//           <div className="flex items-center justify-between text-white">
//             <div className="flex items-center gap-1.5">
//               <Sparkles className="h-4 w-4" />
//               <div className="text-[14px] font-extrabold tracking-tight">Mark&Go</div>
//             </div>
//             <div className="rounded-full bg-black/20 px-2.5 py-0.5 text-[10px] font-semibold animate-pulse">
//               {isLoading ? "感知中..." : isTriggered ? "AI 唤醒" : "AI 闲聊"}
//             </div>
//           </div>
//         </div>

//         <div className="p-6">
//           <div className="mb-4 flex flex-nowrap gap-2 overflow-hidden">
//              <Chip icon={Clock3}>{userInput.current_time}</Chip>
//              <Chip icon={LocateFixed}>{userInput.location_status}</Chip>
//           </div>

//           {isLoading ? (
//              <h1 className="text-[20px] font-bold text-white animate-pulse">大模型正在碰撞你的时空数据...</h1>
//           ) : (
//             <>
//               <h1 className="text-[20px] font-black leading-[1.4] text-white">{llmData?.card_copy || "暂无回应"}</h1>
              
//               {/* 只有在触发了匹配时，才显示【查看清单】按钮 */}
//               {isTriggered && (
//                 <div className="mt-6 flex gap-3">
//                   <button className="flex-1 rounded-[16px] bg-white/10 px-4 py-3.5 text-sm font-semibold text-white/80">忽略</button>
//                   <button onClick={onDetails} className="flex flex-[1.5] items-center justify-center gap-2 rounded-[16px] bg-blue-500 px-4 py-3.5 text-sm font-bold text-white shadow-lg">
//                     查看行动清单 <ArrowRight className="h-4 w-4" />
//                   </button>
//                 </div>
//               )}
//             </>
//           )}
//         </div>
//       </div>
//     </motion.div>
//   );
// }

// // === 详情页展示 ===
// function DetailContainer({ onBack, llmData }) {
//   const plan = llmData?.action_plan;
//   if (!plan || !plan.items) return null;

//   return (
//     <motion.div initial={{ opacity: 0, y: "100%" }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: "100%" }} className="absolute inset-0 z-40 overflow-y-auto px-5 pb-[120px] pt-10 bg-black/80 backdrop-blur-2xl">
//       <button onClick={onBack} className="mb-6 flex w-fit items-center gap-1 rounded-full border border-white/10 bg-black/40 px-3 py-1.5 text-sm font-semibold text-white">
//         <ChevronLeft className="h-4 w-4" /> 返回短视频
//       </button>

//       <GlassCard title={plan.title || "智能重组清单"} right={<span className="text-xs text-blue-300">AI 聚合</span>}>
//         <div className="space-y-4 mt-2">
//           {plan.items.map((text, i) => (
//             <div key={i} className="flex gap-3 text-[14px] leading-relaxed text-white/95 bg-white/5 p-3 rounded-xl border border-white/5">
//               <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-blue-400" /> <span>{text}</span>
//             </div>
//           ))}
//         </div>
//         <div className="mt-6 flex gap-3">
//           <button className="w-full flex justify-center items-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-purple-500 py-3.5 text-sm font-bold text-white shadow-lg transform active:scale-95 transition-transform">
//             <Navigation className="h-4 w-4" /> {plan.button_text || "一键直达"}
//           </button>
//         </div>
//       </GlassCard>
//     </motion.div>
//   );
// }

// // === 主程序 ===
// export default function CyberEchoApp() {
//   const [showDetail, setShowDetail] = useState(false);
//   const [llmData, setLlmData] = useState(null);
//   const [isLoading, setIsLoading] = useState(false);
//   const [cardVisible, setCardVisible] = useState(false);

//   // 用户动态输入的表单状态
//   const [formData, setFormData] = useState({
//     current_time: "18:00",
//     day_type: "Friday",
//     location_status: "距离水牛奶皇后糖水铺1.2km",
//     recent_behavior: "过去30分钟内连续点赞了3个甜品探店视频"
//   });

//   const handleInputChange = (e) => {
//     setFormData({ ...formData, [e.target.name]: e.target.value });
//   };

//   // 触发大模型请求
//   const triggerAI = async () => {
//     setShowDetail(false);
//     setCardVisible(true);
//     setIsLoading(true);
//     setLlmData(null); // 清空上次的数据

//     try {
//         const response = await fetch('http://127.0.0.1:8000/api/trigger_echo', {
//             method: 'POST',
//             headers: { 'Content-Type': 'application/json' },
//             body: JSON.stringify(formData) // 直接发送用户输入的动态数据
//         });
//         const data = await response.json();
//         setLlmData(data);
//     } catch (error) {
//         console.error("请求失败:", error);
//         alert("连接 Python 后端失败，请检查终端。");
//     } finally {
//         setIsLoading(false);
//     }
//   };

//   return (
//     <div className="flex min-h-screen items-center justify-center bg-zinc-950 px-4 font-sans text-white">
//       {/* 左侧动态输入控制台 */}
//       <div className="mr-10 w-[320px]">
//         <div className="rounded-[28px] border border-white/10 bg-white/5 p-6 backdrop-blur-xl">
//            <h2 className="text-2xl font-black mb-1">🎛️ 状态调试器</h2>
//            <p className="text-xs text-white/50 mb-6">修改下方参数，欺骗大模型的时空感知</p>
           
//            <div className="space-y-4 mb-6">
//              <div>
//                 <label className="block text-xs font-bold text-blue-300 mb-1">当前时间 (Time)</label>
//                 <input name="current_time" value={formData.current_time} onChange={handleInputChange} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-sm text-white focus:outline-none focus:border-blue-500" />
//              </div>
//              <div>
//                 <label className="block text-xs font-bold text-blue-300 mb-1">星期 (Day)</label>
//                 <input name="day_type" value={formData.day_type} onChange={handleInputChange} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-sm text-white focus:outline-none focus:border-blue-500" />
//              </div>
//              <div>
//                 <label className="block text-xs font-bold text-blue-300 mb-1">位置状态 (Location)</label>
//                 <input name="location_status" value={formData.location_status} onChange={handleInputChange} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-sm text-white focus:outline-none focus:border-blue-500" />
//              </div>
//              <div>
//                 <label className="block text-xs font-bold text-blue-300 mb-1">最近行为 (Recent Behavior)</label>
//                 <input name="recent_behavior" value={formData.recent_behavior} onChange={handleInputChange} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-sm text-white focus:outline-none focus:border-blue-500" /> 
//              </div>
//            </div>

//            <button 
//              onClick={triggerAI}
//              disabled={isLoading}
//              className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-3 px-4 rounded-xl transition-all disabled:opacity-50 flex justify-center items-center gap-2"
//            >
//              {isLoading ? <span className="animate-spin text-xl">⚙️</span> : "🚀 注入状态并呼叫 AI"}
//            </button>
//         </div>
//       </div>

//       {/* 右侧手机模拟器 */}
//       <div className="relative shrink-0 rounded-[48px] border-[10px] border-[#222] bg-black p-[6px] shadow-[0_0_50px_rgba(0,0,0,0.5)]">
//         <div className="relative h-[800px] w-[380px] overflow-hidden rounded-[38px] bg-zinc-900">
           
//            {/* 通用动态背景：深邃的流光溢彩 */}
//            <img 
//                 src="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1000&auto=format&fit=crop" 
//                 className={cn("absolute inset-0 h-full w-full object-cover transition-all duration-700 blur-sm", showDetail ? "brightness-30" : "brightness-75")} 
//                 alt="bg"
//             />
           
//            {/* 卡片弹出层 */}
//            <AnimatePresence>
//              {cardVisible && !showDetail && (
//                <WakeupCard isLoading={isLoading} llmData={llmData} userInput={formData} onDetails={() => setShowDetail(true)} />
//              )}
//            </AnimatePresence>

//            {/* 详情页 */}
//            <AnimatePresence>
//              {showDetail && <DetailContainer onBack={() => setShowDetail(false)} llmData={llmData} />}
//            </AnimatePresence>

//         </div>
//       </div>
//     </div>
//   );
// }
import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Sparkles, LocateFixed, Clock3, ChevronLeft, CheckCircle2, Navigation } from "lucide-react";

// === 样式工具 ===
function cn(...classes) { return classes.filter(Boolean).join(" "); }

const WEEKDAYS_EN = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const WEEKDAYS_ZH = ["星期日", "星期一", "星期二", "星期三", "星期四", "星期五", "星期六"];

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
      {Icon && <Icon className="h-3.5 w-3.5" />}
      <span>{children}</span>
    </div>
  );
}

// === 预设的演示场景 (方便你在台上快速切换测试) ===
const PRESET_SCENARIOS = {
  food: {
    label: "🍰 探店行为",
    data: {
      current_time: "18:20",
      day_type: "Friday",
      location_status: "公司楼下地铁站",
      recent_behavior: "刚才搜索了'附近好吃的'，并在一个探店视频停留了2分钟。"
    }
  },
  travel: {
    label: "🏰 出行行为",
    data: {
      current_time: "09:00",
      day_type: "Saturday",
      location_status: "准备出门",
      recent_behavior: "点赞了一篇名为'五一去哪儿人少'的图文笔记。"
    }
  },
  growth: {
    label: "💼 焦虑行为",
    data: {
      current_time: "23:30",
      day_type: "Tuesday",
      location_status: "家里卧室",
      recent_behavior: "过去40分钟连续高频上滑，看完了5个搞笑萌宠视频，没有点赞。"
    }
  },
  recipe: {
    label: "🥭 宅家行为",
    data: {
      current_time: "11:00",
      day_type: "Sunday",
      location_status: "小区内",
      recent_behavior: "在生鲜超市小程序里逛了5分钟，未下单切回了短视频。"
    }
  }
};

// === 唤醒卡片 ===
function WakeupCard({ isLoading, llmData, userInput, onDetails }) {
  const isTriggered = llmData?.trigger;

  return (
    <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} className="absolute bottom-[100px] left-5 right-5 z-30">
      <div className="overflow-hidden rounded-[26px] border border-white/15 bg-black/65 shadow-[0_25px_60px_rgba(0,0,0,0.6)] backdrop-blur-3xl">
        <div className={cn("px-6 py-4 transition-colors", isTriggered ? "bg-gradient-to-r from-blue-600/80 to-purple-600/80" : "bg-gradient-to-r from-gray-600/80 to-zinc-600/80")}>
          <div className="flex items-center justify-between text-white">
            <div className="flex items-center gap-1.5">
              <Sparkles className="h-4 w-4" />
              <div className="text-[14px] font-extrabold tracking-tight">Mark&Go</div>
            </div>
            <div className="rounded-full bg-black/20 px-2.5 py-0.5 text-[10px] font-semibold animate-pulse">
              {isLoading ? "推演中..." : isTriggered ? "AI 意图唤醒" : "AI 闲聊"}
            </div>
          </div>
        </div>

        <div className="p-6">
          <div className="mb-4 flex flex-nowrap gap-2 overflow-hidden">
             <Chip icon={Clock3}>{userInput.current_time}</Chip>
             <Chip icon={Clock3}>{userInput.current_date}</Chip>
             <Chip icon={LocateFixed}>{userInput.location_status}</Chip>
          </div>

          {isLoading ? (
             <h1 className="text-[20px] font-bold text-white animate-pulse">正在根据前端行为推演意图...</h1>
          ) : (
            <>
              <h1 className="text-[20px] font-black leading-[1.4] text-white">{llmData?.card_copy || "暂无回应"}</h1>
              
              {/* 只有在触发了匹配时，才显示【查看清单】按钮 */}
              {isTriggered && (
                <div className="mt-6 flex gap-3">
                  <button className="flex-1 rounded-[16px] bg-white/10 px-4 py-3.5 text-sm font-semibold text-white/80">忽略</button>
                  <button onClick={onDetails} className="flex flex-[1.5] items-center justify-center gap-2 rounded-[16px] bg-blue-500 px-4 py-3.5 text-sm font-bold text-white shadow-lg">
                    查看重组清单 <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}

// === 详情页展示 ===
function DetailContainer({ onBack, llmData }) {
  const plan = llmData?.action_plan;
  if (!plan || !plan.items) return null;

  return (
    <motion.div initial={{ opacity: 0, y: "100%" }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: "100%" }} className="absolute inset-0 z-40 overflow-y-auto px-5 pb-[120px] pt-10 bg-black/80 backdrop-blur-2xl">
      <button onClick={onBack} className="mb-6 flex w-fit items-center gap-1 rounded-full border border-white/10 bg-black/40 px-3 py-1.5 text-sm font-semibold text-white">
        <ChevronLeft className="h-4 w-4" /> 返回短视频
      </button>

      <GlassCard title={plan.title || "智能重组清单"} right={<span className="text-xs text-blue-300">AI 聚合</span>}>
        <div className="space-y-4 mt-2">
          {plan.items.map((text, i) => (
            <div key={i} className="flex gap-3 text-[14px] leading-relaxed text-white/95 bg-white/5 p-3 rounded-xl border border-white/5">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-blue-400" /> <span>{text}</span>
            </div>
          ))}
        </div>
        <div className="mt-6 flex gap-3">
          <button className="w-full flex justify-center items-center gap-2 rounded-xl bg-gradient-to-r from-blue-500 to-purple-500 py-3.5 text-sm font-bold text-white shadow-lg transform active:scale-95 transition-transform">
            <Navigation className="h-4 w-4" /> {plan.button_text || "一键直达"}
          </button>
        </div>
      </GlassCard>
    </motion.div>
  );
}

// === 主程序 ===
export default function CyberEchoApp() {
  const [showDetail, setShowDetail] = useState(false);
  const [llmData, setLlmData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [cardVisible, setCardVisible] = useState(false);

  const [calendarSource, setCalendarSource] = useState("CN Auto");
  const [calendarError, setCalendarError] = useState("");
  const metaReqSeq = useRef(0);

  // 用户动态输入的表单状态 (默认加载美食场景)
  const [formData, setFormData] = useState(() => {
    const preset = PRESET_SCENARIOS.food.data;
    const current_date = preset.current_date || nextDateForWeekdayEn(preset.day_type, new Date());
    const w = computeWeekdayMeta(current_date);
    const date_kind = computeFallbackDateKind(current_date);
    return {
      ...preset,
      current_date,
      day_type: w.weekdayEn,
      date_kind,
      is_holiday: false,
      holiday_name: ""
    };
  });

  const refreshDateMeta = async (dateISO) => {
    const seq = ++metaReqSeq.current;
    setCalendarError("");
    const w = computeWeekdayMeta(dateISO);
    setFormData((prev) => ({
      ...prev,
      current_date: dateISO,
      day_type: w.weekdayEn,
      date_kind: computeFallbackDateKind(dateISO),
      is_holiday: false,
      holiday_name: ""
    }));
    try {
      const resp = await fetch(`http://127.0.0.1:8000/api/date_meta?date=${encodeURIComponent(dateISO)}`);
      if (!resp.ok) throw new Error("bad_status");
      const data = await resp.json();
      if (seq !== metaReqSeq.current) return;
      setCalendarSource(data.source || "CN Auto");
      setFormData((prev) => ({
        ...prev,
        current_date: dateISO,
        day_type: data.weekday_en || w.weekdayEn,
        date_kind: data.date_kind || prev.date_kind,
        is_holiday: Boolean(data.is_holiday),
        holiday_name: data.holiday_name || ""
      }));
    } catch (e) {
      if (seq !== metaReqSeq.current) return;
      setCalendarSource("fallback");
      setCalendarError("节假日自动识别不可用（后端未启动或无法联网），已回退为周末/工作日。");
    }
  };

  useEffect(() => {
    if (!formData.current_date) return;
    refreshDateMeta(formData.current_date);
  }, []);

  const handleInputChange = (e) => {
    const name = e.target.name;
    const value = e.target.value;
    if (name === "current_date") {
      refreshDateMeta(value);
      return;
    }
    setFormData({ ...formData, [name]: value });
  };

  // 快捷填入预设数据
  const loadPreset = (presetKey) => {
    const preset = PRESET_SCENARIOS[presetKey].data;
    const current_date = preset.current_date || nextDateForWeekdayEn(preset.day_type, new Date());
    setFormData({
      ...preset,
      current_date,
      day_type: preset.day_type,
      date_kind: computeFallbackDateKind(current_date),
      is_holiday: false,
      holiday_name: ""
    });
    refreshDateMeta(current_date);
    setCardVisible(false); // 切换时收起卡片，保持清爽
  };

  // 触发大模型请求
  const triggerAI = async () => {
    setShowDetail(false);
    setCardVisible(true);
    setIsLoading(true);
    setLlmData(null); 

    try {
        const response = await fetch('http://127.0.0.1:8000/api/trigger_echo', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(formData) 
        });
        const data = await response.json();
        setLlmData(data);
    } catch (error) {
        console.error("请求失败:", error);
        alert("连接 Python 后端失败，请检查终端 uvicorn 是否运行。");
    } finally {
        setIsLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-950 px-4 font-sans text-white">
      {/* 左侧动态输入控制台 */}
      <div className="mr-10 w-[340px]">
        <div className="rounded-[28px] border border-white/10 bg-white/5 p-6 backdrop-blur-xl">
           <h2 className="text-2xl font-black mb-1">🎛️ 意图推演测试器</h2>
           <p className="text-xs text-white/50 mb-5">修改底层感知参数，或使用一键预设</p>
           
           {/* 快捷输入按钮区 */}
           <div className="grid grid-cols-2 gap-2 mb-6">
             {Object.entries(PRESET_SCENARIOS).map(([key, preset]) => (
                <button 
                  key={key} 
                  onClick={() => loadPreset(key)}
                  className="bg-white/10 hover:bg-white/20 text-xs font-bold py-2 px-2 rounded-lg transition-colors border border-white/5"
                >
                  {preset.label}
                </button>
             ))}
           </div>

           <div className="space-y-4 mb-6">
             <div className="grid grid-cols-2 gap-3">
               <div>
                  <label className="block text-[11px] font-bold text-blue-300 mb-1">时间 (Time)</label>
                  <input name="current_time" value={formData.current_time} onChange={handleInputChange} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-sm text-white focus:outline-none focus:border-blue-500" />
               </div>
               <div>
                  <label className="block text-[11px] font-bold text-blue-300 mb-1">日期 (Date)</label>
                  <input type="date" name="current_date" value={formData.current_date} onChange={handleInputChange} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-sm text-white focus:outline-none focus:border-blue-500" />
               </div>
             </div>
             <div className="grid grid-cols-2 gap-3">
               <div>
                  <label className="block text-[11px] font-bold text-blue-300 mb-1">星期 (Auto)</label>
                  <input value={computeWeekdayMeta(formData.current_date).weekdayZh || ""} disabled className="w-full bg-black/20 border border-white/10 rounded-lg p-2 text-sm text-white/80 focus:outline-none" />
               </div>
               <div>
                  <label className="block text-[11px] font-bold text-blue-300 mb-1">节假日 (CN Auto)</label>
                  <input value={formData.holiday_name || ""} disabled className="w-full bg-black/20 border border-white/10 rounded-lg p-2 text-sm text-white/80 focus:outline-none" />
               </div>
             </div>
             <div className="grid grid-cols-2 gap-3">
               <div className="text-[11px] text-white/60">
                 {`来源：${calendarSource}`}
               </div>
               <div className="text-[11px] text-white/60 text-right">
                 {calendarError ? calendarError : `日期类型：${formData.date_kind}`}
               </div>
             </div>
             <div>
                <label className="block text-[11px] font-bold text-blue-300 mb-1">位置状态 (Location)</label>
                <input name="location_status" value={formData.location_status} onChange={handleInputChange} className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-sm text-white focus:outline-none focus:border-blue-500" />
             </div>
             <div>
                <label className="block text-[11px] font-bold text-blue-300 mb-1">最近交互行为 (Behavior Feedback)</label>
                <textarea 
                  name="recent_behavior" 
                  value={formData.recent_behavior} 
                  onChange={handleInputChange} 
                  rows="3"
                  className="w-full bg-black/40 border border-white/10 rounded-lg p-2 text-sm text-white focus:outline-none focus:border-blue-500 resize-none leading-relaxed" 
                /> 
             </div>
           </div>

           <button 
             onClick={triggerAI}
             disabled={isLoading}
             className="w-full bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white font-bold py-3.5 px-4 rounded-xl transition-all disabled:opacity-50 flex justify-center items-center gap-2 shadow-lg"
           >
             {isLoading ? <span className="animate-spin text-xl">⚙️</span> : "🚀 推演意图并呼叫 AI"}
           </button>
        </div>
      </div>

      {/* 右侧手机模拟器 */}
      <div className="relative shrink-0 rounded-[48px] border-[10px] border-[#222] bg-black p-[6px] shadow-[0_0_50px_rgba(0,0,0,0.5)]">
        <div className="relative h-[800px] w-[380px] overflow-hidden rounded-[38px] bg-zinc-900">
           
           {/* 通用动态背景：深邃的流光溢彩 */}
           <img 
                src="https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?q=80&w=1000&auto=format&fit=crop" 
                className={cn("absolute inset-0 h-full w-full object-cover transition-all duration-700 blur-sm", showDetail ? "brightness-30" : "brightness-75")} 
                alt="bg"
            />
           
           {/* 卡片弹出层 */}
           <AnimatePresence>
             {cardVisible && !showDetail && (
               <WakeupCard isLoading={isLoading} llmData={llmData} userInput={formData} onDetails={() => setShowDetail(true)} />
             )}
           </AnimatePresence>

           {/* 详情页 */}
           <AnimatePresence>
             {showDetail && <DetailContainer onBack={() => setShowDetail(false)} llmData={llmData} />}
           </AnimatePresence>

        </div>
      </div>
    </div>
  );
}
