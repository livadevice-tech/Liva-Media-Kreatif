import { useEffect, useRef, useState } from "react";
import { AlertCircle, MessageSquare, Pin, Radio, Search, Wifi, WifiOff } from "lucide-react";
import { useStudioStore } from "../store/useStudioStore";

export function LiveChatPage() {
  const chatMessages = useStudioStore((s) => s.chatMessages);
  const backendUrl = useStudioStore((s) => s.backendUrl);
  const activeBrandId = useStudioStore((s) => s.activeBrandId);
  const togglePinChat = useStudioStore((s) => s.togglePinChat);
  const appendLiveChatMessage = useStudioStore((s) => s.appendLiveChatMessage);
  const pushPromoToActiveScene = useStudioStore((s) => s.pushPromoToActiveScene);

  const [filterPlatform, setFilterPlatform] = useState<"all" | "shopee" | "tiktok">("all");
  const [query, setQuery] = useState("");
  const [wsConnected, setWsConnected] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const clean = backendUrl.trim().replace(/\/+$/, "");
    if (!clean) return;
    const wsUrl = clean.replace(/^http/, "ws") + `/ws/v1/sessions/${activeBrandId}`;
    try {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;
      ws.onopen = () => setWsConnected(true);
      ws.onclose = () => setWsConnected(false);
      ws.onerror = () => setWsConnected(false);
      ws.onmessage = (ev) => {
        try {
          const data = JSON.parse(String(ev.data));
          if (data?.type === "chat.message" && data.message) {
            appendLiveChatMessage({
              id: data.id || `ws-${Date.now()}`,
              platform: data.platform === "tiktok" ? "tiktok" : "shopee",
              senderName: data.senderName || "Viewer",
              message: data.message,
              timestamp: new Date().toLocaleTimeString("id-ID"),
              isMock: false,
            });
          }
        } catch {
          // ignore
        }
      };
      return () => {
        ws.close();
        wsRef.current = null;
      };
    } catch {
      setWsConnected(false);
    }
  }, [backendUrl, activeBrandId, appendLiveChatMessage]);

  const filtered = chatMessages.filter((msg) => {
    if (filterPlatform !== "all" && msg.platform !== filterPlatform) return false;
    if (
      query.trim() &&
      !msg.message.toLowerCase().includes(query.toLowerCase()) &&
      !msg.senderName.toLowerCase().includes(query.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <div className="p-6 space-y-5 flex flex-col h-full overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Live Chat Monitor</h1>
          <p className="text-xs text-slate-400 mt-1">
            Monitor komentar real-time Shopee Live &amp; TikTok Live + pin komentar langsung ke
            overlay Live Studio.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border ${
              wsConnected
                ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                : "bg-slate-800/80 text-slate-400 border-slate-700"
            }`}
          >
            {wsConnected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            {wsConnected ? "WS Relay Connected" : "WS Offline"}
          </span>

          {(["all", "shopee", "tiktok"] as const).map((plat) => (
            <button
              key={plat}
              type="button"
              onClick={() => setFilterPlatform(plat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold uppercase transition-colors ${
                filterPlatform === plat
                  ? "bg-indigo-600 text-white"
                  : "bg-[#151a27] text-slate-400 hover:text-white border border-[#242c40]"
              }`}
            >
              {plat}
            </button>
          ))}
        </div>
      </div>

      {/* Explicit Connection Status Banner */}
      <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center gap-3 text-xs text-amber-200">
        <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
        <span>
          {wsConnected
            ? "WebSocket Relay terhubung ke Liva Studio Backend. Pesan berlabel [MOCK PREVIEW] adalah contoh UI sampai akun Shopee/TikTok terotorisasi."
            : "WebSocket Relay belum terhubung ke backend. Pesan di bawah adalah data mock preview terisolasi."}
        </span>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Cari nama penonton atau isi komentar..."
          className="w-full pl-9 pr-3 py-2 rounded-lg bg-[#111520] border border-[#22293a] text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-indigo-500"
        />
      </div>

      {/* Chat List */}
      <div className="flex-1 overflow-y-auto space-y-2 pr-1">
        {filtered.length === 0 ? (
          <div className="h-40 flex flex-col items-center justify-center text-xs text-slate-500">
            <MessageSquare className="w-7 h-7 mb-2 opacity-40" />
            Tidak ada komentar yang cocok.
          </div>
        ) : (
          filtered.map((msg) => (
            <div
              key={msg.id}
              className={`p-3.5 rounded-xl border flex items-start justify-between gap-3 ${
                msg.pinned
                  ? "bg-indigo-500/10 border-indigo-500/40"
                  : "bg-[#111520] border-[#22293a]"
              }`}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 text-[11px]">
                  <span
                    className={`px-1.5 py-0.5 rounded font-bold uppercase ${
                      msg.platform === "shopee"
                        ? "bg-orange-500/20 text-orange-300"
                        : "bg-cyan-500/20 text-cyan-300"
                    }`}
                  >
                    {msg.platform}
                  </span>
                  <span className="font-semibold text-white">{msg.senderName}</span>
                  {msg.senderBadge && (
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 text-[10px] uppercase">
                      {msg.senderBadge}
                    </span>
                  )}
                  <span className="font-mono text-slate-500">{msg.timestamp}</span>
                </div>
                <p className="text-xs text-slate-200">{msg.message}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    pushPromoToActiveScene(
                      `Q&A · @${msg.senderName}`,
                      msg.message.replace("[MOCK PREVIEW] ", "")
                    )
                  }
                  title="Tampilkan komentar ini di overlay Live Studio"
                  className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-[#181f30] hover:bg-indigo-600/30 text-indigo-300 text-[10px] font-semibold"
                >
                  <Radio className="w-3 h-3" /> Overlay
                </button>
                <button
                  type="button"
                  onClick={() => togglePinChat(msg.id)}
                  title={msg.pinned ? "Unpin komentar" : "Pin komentar"}
                  className={`p-1.5 rounded-lg transition-colors ${
                    msg.pinned
                      ? "bg-indigo-600 text-white"
                      : "bg-[#181f30] text-slate-400 hover:text-white"
                  }`}
                >
                  <Pin className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
