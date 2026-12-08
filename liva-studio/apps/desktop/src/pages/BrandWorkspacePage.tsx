import { useState } from "react";
import { Briefcase, CheckCircle2, Plus, Server } from "lucide-react";
import { useStudioStore } from "../store/useStudioStore";

export function BrandWorkspacePage() {
  const brands = useStudioStore((s) => s.brands);
  const activeBrandId = useStudioStore((s) => s.activeBrandId);
  const backendHealth = useStudioStore((s) => s.backendHealth);
  const setActiveBrand = useStudioStore((s) => s.setActiveBrand);
  const addBrandWorkspace = useStudioStore((s) => s.addBrandWorkspace);

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [studioName, setStudioName] = useState("Studio Balam A1");

  const handleCreate = () => {
    if (!name.trim()) return;
    addBrandWorkspace(name, code || name.slice(0, 4), studioName);
    setName("");
    setCode("");
  };

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Brand Workspace (Multi-Tenant)</h1>
          <p className="text-xs text-slate-400 mt-1">
            Isolasi katalog produk, promo overlay, dan otorisasi akun platform per brand klien.
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold border ${
            backendHealth.online
              ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
              : "bg-slate-800/80 text-slate-400 border-slate-700"
          }`}
        >
          <Server className="w-3.5 h-3.5" />
          {backendHealth.online
            ? backendHealth.mysqlConnected
              ? "Backend + MySQL Online"
              : "Backend Online (MySQL Offline)"
            : "Local Standalone Mode"}
        </span>
      </div>

      {/* Create New Workspace */}
      <div className="bg-[#111520] border border-[#22293a] rounded-xl p-5 space-y-3">
        <div className="text-xs font-bold text-white">Tambah Brand Workspace Baru</div>
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama Brand (cth: Sariayu Official)"
            className="md:col-span-2 px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-xs text-white"
          />
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Kode (cth: SRY)"
            className="px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-xs text-white uppercase font-mono"
          />
          <div className="flex gap-2">
            <input
              type="text"
              value={studioName}
              onChange={(e) => setStudioName(e.target.value)}
              placeholder="Studio"
              className="flex-1 px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-xs text-white"
            />
            <button
              type="button"
              onClick={handleCreate}
              className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0"
            >
              <Plus className="w-3.5 h-3.5" /> Buat
            </button>
          </div>
        </div>
      </div>

      {/* Brand Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {brands.map((brand) => {
          const active = brand.id === activeBrandId;
          return (
            <div
              key={brand.id}
              onClick={() => setActiveBrand(brand.id)}
              className={`p-5 rounded-xl border cursor-pointer transition-colors space-y-3 ${
                active
                  ? "bg-indigo-500/15 border-indigo-500/50"
                  : "bg-[#111520] border-[#22293a] hover:border-[#323e5c]"
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="px-2 py-0.5 rounded bg-[#1a2236] font-mono text-[11px] font-bold text-indigo-300">
                  {brand.code}
                </span>
                {active ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5" /> ACTIVE
                  </span>
                ) : (
                  <Briefcase className="w-4 h-4 text-slate-500" />
                )}
              </div>
              <div>
                <div className="text-sm font-bold text-white">{brand.name}</div>
                <div className="text-xs text-slate-400 mt-0.5">{brand.studioName}</div>
              </div>
              <div className="flex items-center gap-1.5 pt-1">
                {brand.activePlatforms.map((p) => (
                  <span
                    key={p}
                    className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                      p === "shopee"
                        ? "bg-orange-500/20 text-orange-300"
                        : "bg-cyan-500/20 text-cyan-300"
                    }`}
                  >
                    {p}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
