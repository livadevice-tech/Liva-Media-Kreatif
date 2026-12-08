import { useState } from "react";
import { ExternalLink, Lock, ShieldAlert, ShieldCheck } from "lucide-react";
import { useStudioStore } from "../store/useStudioStore";
import { requestOfficialOAuthUrl } from "../services/backendClient";

export function AccountCenterPage() {
  const accounts = useStudioStore((s) => s.accounts);
  const backendUrl = useStudioStore((s) => s.backendUrl);
  const activeBrandId = useStudioStore((s) => s.activeBrandId);

  const [authNotice, setAuthNotice] = useState<string | null>(null);
  const [loadingPlatform, setLoadingPlatform] = useState<string | null>(null);

  const handleStartOAuth = async (platform: "shopee" | "tiktok") => {
    setAuthNotice(null);
    setLoadingPlatform(platform);
    const res = await requestOfficialOAuthUrl(backendUrl, platform, activeBrandId);
    setLoadingPlatform(null);

    if (!res.ok || !res.authorizeUrl) {
      setAuthNotice(
        res.error || "Endpoint OAuth belum siap. Periksa konfigurasi .env backend."
      );
      return;
    }
    window.open(res.authorizeUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full">
      <div>
        <h1 className="text-xl font-bold text-white">Platform Account Center</h1>
        <p className="text-xs text-slate-400 mt-1">
          Hubungkan akun toko Shopee dan TikTok menggunakan alur otorisasi resmi (OAuth 2.0).
        </p>
      </div>

      {/* Security Policy Banner */}
      <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-start gap-3">
        <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
        <div className="text-xs text-emerald-100/90 space-y-1">
          <div className="font-semibold text-emerald-300">
            Kebijakan Keamanan Akun Marketplace (Zero Password Policy)
          </div>
          <p className="text-emerald-200/80 leading-relaxed">
            Liva Studio <strong>tidak pernah</strong> meminta atau menyimpan password akun Shopee
            maupun TikTok Anda. Seluruh koneksi menggunakan redirect OAuth resmi dan token
            terenkripsi AES-256-GCM di backend. Autentikasi akun tidak otomatis memberikan akses
            API Live/Chat jika akun belum memenuhi syarat izin platform.
          </p>
        </div>
      </div>

      {authNotice && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200">
          {authNotice}
        </div>
      )}

      {/* Account Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {accounts.map((acc) => {
          const isShopee = acc.platform === "shopee";
          const busy = loadingPlatform === acc.platform;
          return (
            <div
              key={acc.id}
              className="bg-[#111520] border border-[#22293a] rounded-xl p-5 flex flex-col justify-between gap-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-bold px-2.5 py-1 rounded-md uppercase tracking-wide ${
                      isShopee
                        ? "bg-orange-500/20 text-orange-300 border border-orange-500/30"
                        : "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                    }`}
                  >
                    {isShopee ? "Shopee Official Integration" : "TikTok Login Kit (OAuth 2.0)"}
                  </span>
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-400 uppercase">
                    {acc.status}
                  </span>
                </div>

                <div>
                  <div className="text-sm font-bold text-white">{acc.accountName}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{acc.storeName}</div>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 text-[11px]">
                  <div className="p-2.5 rounded-lg bg-[#0b0e16] border border-[#1f2638]">
                    <div className="text-slate-500">Live Stream API</div>
                    <div className="font-semibold text-slate-300 mt-0.5">
                      {acc.liveApiEligible ? "Eligible" : "Belum Terverifikasi"}
                    </div>
                  </div>
                  <div className="p-2.5 rounded-lg bg-[#0b0e16] border border-[#1f2638]">
                    <div className="text-slate-500">Live Chat API</div>
                    <div className="font-semibold text-slate-300 mt-0.5">
                      {acc.chatApiEligible ? "Eligible" : "Belum Terverifikasi"}
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#202636] flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                  <Lock className="w-3.5 h-3.5" /> Token terenkripsi AES-256-GCM
                </span>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleStartOAuth(acc.platform)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors disabled:opacity-60"
                >
                  {busy ? "Menghubungkan..." : "Connect via OAuth Resmi"}
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="p-3.5 rounded-lg bg-[#111520] border border-[#22293a] flex items-center gap-2.5 text-xs text-slate-400">
        <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
        Stream Key RTMP tidak pernah ditulis ke file log aplikasi maupun dikirim tanpa enkripsi.
      </div>
    </div>
  );
}
