import { useState } from "react";
import { Plus, Radio, ShoppingBag, Sparkles, Trash2 } from "lucide-react";
import { useStudioStore } from "../store/useStudioStore";

function formatIdr(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function ProductPromotionsPage() {
  const brands = useStudioStore((s) => s.brands);
  const activeBrandId = useStudioStore((s) => s.activeBrandId);
  const products = useStudioStore((s) => s.products);
  const addProduct = useStudioStore((s) => s.addProduct);
  const removeProduct = useStudioStore((s) => s.removeProduct);
  const pushPromoToActiveScene = useStudioStore((s) => s.pushPromoToActiveScene);
  const setActiveNav = useStudioStore((s) => s.setActiveNav);

  const [sku, setSku] = useState("");
  const [name, setName] = useState("");
  const [priceIdr, setPriceIdr] = useState("");
  const [promoPriceIdr, setPromoPriceIdr] = useState("");
  const [badgeText] = useState("ETALASE #01 · FLASH SALE");
  const [customBannerTitle, setCustomBannerTitle] = useState("VOUCHER LIVE SPESIAL");
  const [customBannerText, setCustomBannerText] = useState(
    "KLAIM VOUCHER DISKON 25% + GRATIS ONGKIR SEKARANG!"
  );
  const [pushedFeedback, setPushedFeedback] = useState<string | null>(null);

  const activeBrand = brands.find((b) => b.id === activeBrandId) || brands[0];
  const brandProducts = products.filter((p) => p.brandId === activeBrand?.id);

  const handleAddProduct = () => {
    if (!name.trim() || !sku.trim() || !activeBrand) return;
    addProduct({
      brandId: activeBrand.id,
      sku: sku.trim().toUpperCase(),
      name: name.trim(),
      priceIdr: Number(priceIdr || 0),
      promoPriceIdr: promoPriceIdr ? Number(promoPriceIdr) : undefined,
      badgeText: badgeText.trim() || undefined,
    });
    setSku("");
    setName("");
    setPriceIdr("");
    setPromoPriceIdr("");
  };

  const triggerPush = (title: string, text: string) => {
    pushPromoToActiveScene(title, text);
    setPushedFeedback(`Overlay "${title}" berhasil dipasang ke Live Studio scene aktif!`);
    setTimeout(() => setPushedFeedback(null), 3000);
  };

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Product &amp; Promotional Overlays</h1>
          <p className="text-xs text-slate-400 mt-1">
            Brand aktif: <strong className="text-indigo-300">{activeBrand?.name}</strong> — dorong
            banner produk &amp; voucher langsung ke Live Studio Program Output dalam 1 klik.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveNav("live-studio")}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#161c2c] hover:bg-[#1e263b] text-indigo-300 text-xs font-semibold border border-indigo-500/30"
        >
          <Radio className="w-3.5 h-3.5" /> Lihat di Live Studio
        </button>
      </div>

      {pushedFeedback && (
        <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs text-emerald-200 font-medium">
          {pushedFeedback}
        </div>
      )}

      {/* Quick Promo Banner Push */}
      <div className="bg-[#111520] border border-[#22293a] rounded-xl p-5 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold text-white">
          <Sparkles className="w-4 h-4 text-amber-400" />
          Quick Promotional Lower-Third Push
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <input
            type="text"
            value={customBannerTitle}
            onChange={(e) => setCustomBannerTitle(e.target.value)}
            placeholder="Judul Badge"
            className="px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-xs text-white"
          />
          <input
            type="text"
            value={customBannerText}
            onChange={(e) => setCustomBannerText(e.target.value)}
            placeholder="Teks Promo Lower Third..."
            className="md:col-span-2 px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-xs text-white"
          />
        </div>
        <button
          type="button"
          onClick={() => triggerPush(customBannerTitle, customBannerText)}
          className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
        >
          Push Banner ke Live Scene Sekarang
        </button>
      </div>

      {/* Add Product Form */}
      <div className="bg-[#111520] border border-[#22293a] rounded-xl p-5 space-y-3">
        <div className="text-xs font-bold text-white flex items-center gap-2">
          <ShoppingBag className="w-4 h-4 text-indigo-400" />
          Katalog SKU Produk ({brandProducts.length})
        </div>

        <div className="grid grid-cols-1 md:grid-cols-6 gap-2.5">
          <input
            type="text"
            value={sku}
            onChange={(e) => setSku(e.target.value)}
            placeholder="SKU"
            className="px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-xs text-white font-mono"
          />
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama Produk"
            className="md:col-span-2 px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-xs text-white"
          />
          <input
            type="number"
            value={priceIdr}
            onChange={(e) => setPriceIdr(e.target.value)}
            placeholder="Harga Normal"
            className="px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-xs text-white font-mono"
          />
          <input
            type="number"
            value={promoPriceIdr}
            onChange={(e) => setPromoPriceIdr(e.target.value)}
            placeholder="Harga Promo"
            className="px-3 py-2 rounded-lg bg-[#0b0e16] border border-[#252e45] text-xs text-white font-mono"
          />
          <button
            type="button"
            onClick={handleAddProduct}
            className="px-3 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Tambah
          </button>
        </div>

        {/* Product List */}
        <div className="divide-y divide-[#1f2638] pt-2">
          {brandProducts.map((prod) => (
            <div
              key={prod.id}
              className="py-3 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#1a2236] text-indigo-300 font-bold">
                    {prod.sku}
                  </span>
                  <span className="text-xs font-bold text-white truncate">{prod.name}</span>
                </div>
                <div className="text-[11px] font-mono mt-1 flex items-center gap-2">
                  {prod.promoPriceIdr ? (
                    <>
                      <span className="text-emerald-400 font-bold">
                        {formatIdr(prod.promoPriceIdr)}
                      </span>
                      <span className="text-slate-500 line-through">
                        {formatIdr(prod.priceIdr)}
                      </span>
                    </>
                  ) : (
                    <span className="text-slate-300">{formatIdr(prod.priceIdr)}</span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    triggerPush(
                      prod.badgeText || `SKU ${prod.sku}`,
                      `${prod.name} — ${formatIdr(prod.promoPriceIdr || prod.priceIdr)}`
                    )
                  }
                  className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold"
                >
                  Tampilkan di Live
                </button>
                <button
                  type="button"
                  onClick={() => removeProduct(prod.id)}
                  className="p-1.5 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-300"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
