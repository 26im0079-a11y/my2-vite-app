import React, { useState, useEffect, useRef } from 'react';

// --- 型定義 ---
type TabMode = 'shop' | 'atelier';

type Customer = {
  name: string;
  dialogueSuccess: string;
  dialogueNormal: string;
  dialogueFail: string;
  basePrice: number;
  wantedPotionId: string; // 欲しいポーションのID
};

type Material = {
  id: string;
  name: string;
  emoji: string;
  count: number; // プレイヤーの所持数
};

type PotionRecipe = {
  id: string;
  name: string;
  colorClass: string; // 大釜や液体の色（Tailwind用）
  requiredMaterials: { materialId: string; amount: number }[];
};

// --- サンプルデータ設定 ---
const INITIAL_MATERIALS: Material[] = [
  { id: 'herb_red', name: '妖精の赤ハーブ', emoji: '🌿', count: 5 },
  { id: 'mushroom_blue', name: '夜光の青キノコ', emoji: '🍄', count: 3 },
  { id: 'water_pure', name: '清らかな湧き水', emoji: '🧪', count: 10 },
];

const RECIPES: PotionRecipe[] = [
  {
    id: 'potion_heal',
    name: '治癒の赤いポーション',
    colorClass: 'bg-red-600',
    requiredMaterials: [
      { materialId: 'herb_red', amount: 2 },
      { materialId: 'water_pure', amount: 1 },
    ],
  },
  {
    id: 'potion_mana',
    name: '魔力の青いポーション',
    colorClass: 'bg-blue-600',
    requiredMaterials: [
      { materialId: 'mushroom_blue', amount: 2 },
      { materialId: 'water_pure', amount: 1 },
    ],
  },
];

const SAMPLE_CUSTOMERS: Customer[] = [
  {
    name: "旅の女戦士",
    wantedPotionId: "potion_heal",
    basePrice: 100,
    dialogueSuccess: "完璧な品質ね！また来るわ！多めに払っておくわね。",
    dialogueNormal: "うん、悪くないポーションだ。これなら次の魔物退治も安心さ。",
    dialogueFail: "……あんた、ちょっと失礼だぜ。こんな薄まったやつじゃ戦えないよ。"
  },
  {
    name: "怪しげな魔術師",
    wantedPotionId: "potion_mana",
    basePrice: 150,
    dialogueSuccess: "ほほう……これほど純度が高いとはね。お得意様、ってやつかしらね。",
    dialogueNormal: "ククク、確かな効き目だ。対価としては妥当なところだろう。",
    dialogueFail: "……おいおい、私を騙せると思ったのかい？こんなの泥水と同じだよ。"
  }
];

export default function PotionMerchantGame() {
  // --- 基本ステータス ---
  const [currentTab, setCurrentTab] = useState<TabMode>('atelier'); // 最初は工房から開始
  const [gold, setGold] = useState<number>(0);
  const [materials, setMaterials] = useState<Material[]>(INITIAL_MATERIALS);
  const [inventoryPotions, setInventoryPotions] = useState<{ [key: string]: number }>({
    potion_heal: 0,
    potion_mana: 0,
  });

  // --- 調合（工房）システムのステータス ---
  const [selectedRecipe, setSelectedRecipe] = useState<PotionRecipe>(RECIPES[0]);
  const [cauldronMaterials, setCauldronMaterials] = useState<{ [key: string]: number }>({});
  const [stirCount, setStirCount] = useState<number>(0); // かき混ぜた回数
  const [atelierMessage, setAtelierMessage] = useState<string>("レシピを見て材料を大釜に入れよう。");

  // --- お店（交渉）システムのステータス ---
  const [currentCustomer, setCurrentCustomer] = useState<Customer>(SAMPLE_CUSTOMERS[0]);
  const [successCount, setSuccessCount] = useState<number>(0);
  const [gaugePosition, setGaugePosition] = useState<number>(0);
  const [isMoving, setIsMoving] = useState<boolean>(true);
  const [shopMessage, setShopMessage] = useState<string>("タイミングよくタップして交渉しよう！");
  const [customerSpeech, setCustomerSpeech] = useState<string>("");
  const [finalPrice, setFinalPrice] = useState<number | null>(null);

  // 交渉メーター用アニメーション設定
  const requestRef = useRef<number | null>(null);
  const directionRef = useRef<number>(1);
  const speed = 2.5;

  // 初期セリフの設定
  useEffect(() => {
    const wantedName = RECIPES.find(r => r.id === currentCustomer.wantedPotionId)?.name || "ポーション";
    setCustomerSpeech(`「${wantedName}」を買いにきたよ。`);
  }, [currentCustomer]);

  // 交渉メーターのアニメーション処理
  useEffect(() => {
    const updateGauge = () => {
      if (isMoving && currentTab === 'shop') {
        setGaugePosition((prev) => {
          let next = prev + directionRef.current * speed;
          if (next >= 100) { next = 100; directionRef.current = -1; }
          else if (next <= 0) { next = 0; directionRef.current = 1; }
          return next;
        });
        requestRef.current = requestAnimationFrame(updateGauge);
      }
    };
    if (isMoving && currentTab === 'shop') {
      requestRef.current = requestAnimationFrame(updateGauge);
    }
    return () => { if (requestRef.current) cancelAnimationFrame(requestRef.current); };
  }, [isMoving, currentTab]);


  // ==========================================
  // 🧪 工房（アトリエ）のロジック
  // ==========================================

  // 材料を大釜へ投入する
  const addMaterialToCauldron = (materialId: string) => {
    // プレイヤーの所持数チェック
    const targetMat = materials.find(m => m.id === materialId);
    if (!targetMat || targetMat.count <= 0) {
      setAtelierMessage("その材料はもう持っていないよ！");
      return;
    }

    // 所持数を1減らす
    setMaterials(prev => prev.map(m => m.id === materialId ? { ...m, count: m.count - 1 } : m));
    // 大釜に1足す
    setCauldronMaterials(prev => ({ ...prev, [materialId]: (prev[materialId] || 0) + 1 }));
    setAtelierMessage(`${targetMat.name}を大釜に入れた。`);
  };

  // 大釜をかき混ぜる（スマホはタップ、PCはクリック連打でも可）
  const handleStir = () => {
    setStirCount(prev => {
      const next = prev + 1;
      if (next >= 5) {
        // 5回混ぜたら完成チェック
        checkPotionCompletion();
        return 0;
      }
      setAtelierMessage(`大釜をぐるぐるとかき混ぜている... (${next}/5)`);
      return next;
    });
  };

  // ポーションの完成判定
  const checkPotionCompletion = () => {
    // 選んでいるレシピの必要素材と大釜の中身を比較
    let isSuccess = true;
    selectedRecipe.requiredMaterials.forEach(req => {
      const inCauldron = cauldronMaterials[req.materialId] || 0;
      if (inCauldron !== req.amount) {
        isSuccess = false;
      }
    });

    // 余計な材料が入っていないかもチェック
    Object.keys(cauldronMaterials).forEach(key => {
      const req = selectedRecipe.requiredMaterials.find(r => r.materialId === key);
      if (!req && cauldronMaterials[key] > 0) isSuccess = false;
    });

    if (isSuccess) {
      // 成功：ポーション在庫を増やす
      setInventoryPotions(prev => ({ ...prev, [selectedRecipe.id]: (prev[selectedRecipe.id] || 0) + 1 }));
      setAtelierMessage(`✨ 調合大成功！「${selectedRecipe.name}」が1本完成した！`);
    } else {
      // 失敗：不気味なドロドロになる（材料は消滅）
      setAtelierMessage("🤢 レシピと分量が違う！調合に失敗して紫の煙が立ち込めた…");
    }

    // 大釜をリセット
    setCauldronMaterials({});
  };

  // 大釜をひっくり返して中身を捨てる（やり直し）
  const clearCauldron = () => {
    // 捨てた材料を一部カバンに戻す処理などを入れても良いですが、今回はそのまま消滅リセット
    setCauldronMaterials({});
    setStirCount(0);
    setAtelierMessage("大釜を空っぽにして、きれいに洗い流した。");
  };


  // ==========================================
  // 💰 お店（売買交渉）のロジック
  // ==========================================
  const handleTapShop = () => {
    if (!isMoving) return;

    // 要求ポーションをプレイヤーが持っているか確認
    const stock = inventoryPotions[currentCustomer.wantedPotionId] || 0;
    if (stock <= 0) {
      setShopMessage("要求されたポーションの在庫がないよ！工房で作ろう。");
      return;
    }

    setIsMoving(false);
    const distanceFromCenter = Math.abs(gaugePosition - 50);
    let multiplier = 1.0;
    let newSuccessCount = successCount;

    if (distanceFromCenter <= 6) {
      newSuccessCount += 1;
      setSuccessCount(newSuccessCount);

      if (newSuccessCount >= 3) {
        multiplier = 1.5;
        setCustomerSpeech(`「${currentCustomer.dialogueSuccess}」`);
        setShopMessage("✨ 3回連続ど真ん中！大成功！お得意様プライス！ ✨");
        setFinalPrice(Math.round(currentCustomer.basePrice * multiplier));
      } else {
        setShopMessage(`🎯 ど真ん中ヒット！ (${newSuccessCount}/3回) 交渉を維持している！`);
        setTimeout(() => { setIsMoving(true); }, 1000);
        return;
      }
    } else if (distanceFromCenter <= 18) {
      multiplier = 1.0;
      setSuccessCount(0);
      setCustomerSpeech(`「${currentCustomer.dialogueNormal}」`);
      setShopMessage("👍 成功！通常の価格で納得してくれた。");
      setFinalPrice(Math.round(currentCustomer.basePrice * multiplier));
    } else {
      multiplier = 0.5;
      setSuccessCount(0);
      setCustomerSpeech(`「${currentCustomer.dialogueFail}」`);
      setShopMessage("😨 失敗……カモにされたか、機嫌を損ねてしまった。");
      setFinalPrice(Math.round(currentCustomer.basePrice * multiplier));
    }
  };

  const nextCustomer = () => {
    // 在庫を1つ減らす
    setInventoryPotions(prev => ({
      ...prev,
      [currentCustomer.wantedPotionId]: Math.max(0, prev[currentCustomer.wantedPotionId] - 1)
    }));

    if (finalPrice !== null) {
      setGold((prev) => prev + finalPrice);
    }

    const nextIdx = Math.floor(Math.random() * SAMPLE_CUSTOMERS.length);
    const nextCust = SAMPLE_CUSTOMERS[nextIdx];
    
    setCurrentCustomer(nextCust);
    setSuccessCount(0);
    setFinalPrice(null);
    setGaugePosition(0);
    directionRef.current = 1;
    setIsMoving(true);
    setShopMessage("タイミングよくタップして交渉しよう！");
  };


  return (
    <div className="min-h-screen bg-stone-900 text-stone-100 flex flex-col items-center justify-between font-mono select-none">
      
      {/* 🔮 上部共通ヘッダー */}
      <div className="w-full max-w-md bg-stone-800 border-b-2 border-amber-700 p-4 flex justify-between items-center shadow-md">
        <div className="flex flex-col">
          <span className="text-amber-500 font-bold text-sm">🧹 魔女の隠れ古小屋</span>
          <div className="flex gap-2 text-[11px] text-stone-400 mt-0.5">
            <span>🟥×{inventoryPotions.potion_heal}</span>
            <span>🟦×{inventoryPotions.potion_mana}</span>
          </div>
        </div>
        <span className="text-xl font-bold text-yellow-400">💰 {gold} G</span>
      </div>

      {/* 🔄 タブ切り替えボタン */}
      <div className="w-full max-w-md flex bg-stone-950 p-1 border-b border-stone-800">
        <button 
          onClick={() => setCurrentTab('atelier')}
          className={`flex-1 py-2 text-sm font-bold rounded transition-all ${currentTab === 'atelier' ? 'bg-amber-800 text-white shadow' : 'text-stone-500 hover:text-stone-300'}`}
        >
          🧪 ポーション工房
        </button>
        <button 
          onClick={() => setCurrentTab('shop')}
          className={`flex-1 py-2 text-sm font-bold rounded transition-all ${currentTab === 'shop' ? 'bg-amber-800 text-white shadow' : 'text-stone-500 hover:text-stone-300'}`}
        >
          💰 怪しげなお店
        </button>
      </div>

      {/* 📦 メインコンテンツエリア */}
      <div className="w-full max-w-md flex-1 p-4 flex flex-col justify-between overflow-y-auto">
        
        {/* ==================== 🧪 工房タブの表示 ==================== */}
        {currentTab === 'atelier' && (
          <div className="flex-1 flex flex-col justify-between gap-4">
            
            {/* レシピの羊皮紙エフェクト */}
            <div className="bg-amber-50 text-stone-900 rounded-xl p-4 shadow-xl border-2 border-amber-200 font-sans relative">
              <div className="absolute right-3 top-2 text-xs text-amber-800/60 font-bold">Old Recipe</div>
              <h3 className="font-bold text-base text-amber-900 mb-2">📜 調合の書</h3>
              <div className="flex gap-2 mb-3">
                {RECIPES.map(r => (
                  <button 
                    key={r.id}
                    onClick={() => { setSelectedRecipe(r); setCauldronMaterials({}); setStirCount(0); }}
                    className={`text-xs px-2 py-1 rounded border transition-all ${selectedRecipe.id === r.id ? 'bg-amber-900 text-white border-amber-950 font-bold' : 'bg-amber-100 text-amber-800 border-amber-300'}`}
                  >
                    {r.name}
                  </button>
                ))}
              </div>
              <p className="text-xs text-stone-700 font-semibold mb-1">【必要な分量】</p>
              <ul className="text-xs space-y-1 text-stone-600 pl-1">
                {selectedRecipe.requiredMaterials.map(req => {
                  const mat = INITIAL_MATERIALS.find(m => m.id === req.materialId);
                  return <li key={req.materialId}>・{mat?.emoji} {mat?.name}: <span className="font-bold text-stone-900">{req.amount}個</span></li>;
                })}
              </ul>
            </div>

            {/* 大釜のビジュアルエリア */}
            <div className="bg-stone-850 border border-stone-800 rounded-xl p-4 flex flex-col items-center relative shadow-inner">
              <span className="text-[11px] text-amber-500/80 font-bold mb-2">【魔女の大釜】</span>
              
              {/* 大釜本体 */}
              <div className="w-32 h-32 rounded-full bg-stone-950 border-4 border-stone-700 relative flex items-center justify-center shadow-lg overflow-hidden">
                {/* 釜の中の魔法液体（入っている数に応じて色が変わったり変化する表現のベース） */}
                <div className={`absolute bottom-0 left-0 right-0 top-6 opacity-60 rounded-b-full transition-all duration-500 ${
                  Object.keys(cauldronMaterials).length > 0 ? selectedRecipe.colorClass : 'bg-zinc-800'
                } ${stirCount > 0 ? 'animate-pulse' : ''}`} />
                
                {/* 釜の中の具材数ビジュアル */}
                <div className="z-10 text-center">
                  <span className="text-3xl block animate-bounce">🥣</span>
                  <span className="text-[10px] text-stone-400 bg-stone-900/80 px-1.5 py-0.5 rounded">
                    中身: {Object.values(cauldronMaterials).reduce((a, b) => a + b, 0)} 個
                  </span>
                </div>
              </div>

              {/* ナレーションテキスト */}
              <p className="text-xs text-stone-300 text-center mt-3 bg-stone-950 border border-stone-800 p-2 rounded w-full min-h-[48px] flex items-center justify-center">
                {atelierMessage}
              </p>

              {/* 大釜リセットボタン */}
              {Object.keys(cauldronMaterials).length > 0 && (
                <button onClick={clearCauldron} className="text-[10px] text-red-400 mt-2 hover:underline">
                  ⚠️ 大釜を空にしてやり直す
                </button>
              )}
            </div>

            {/* 所持材料バッグ（ここをタップして釜に入れる） */}
            <div className="bg-stone-950 p-3 rounded-xl border border-stone-800">
              <p className="text-[11px] text-stone-500 font-bold mb-2">🎒 手持ちの材料袋 (タップで大釜に投入)</p>
              <div className="grid grid-cols-3 gap-2">
                {materials.map(mat => (
                  <button
                    key={mat.id}
                    onClick={() => addMaterialToCauldron(mat.id)}
                    className="bg-stone-800 hover:bg-stone-700 active:scale-95 border border-stone-700 rounded-lg p-2 text-center transition-all flex flex-col items-center"
                  >
                    <span className="text-xl">{mat.emoji}</span>
                    <span className="text-[10px] text-stone-200 mt-1 font-sans truncate w-full">{mat.name}</span>
                    <span className="text-xs font-bold text-amber-500 mt-0.5">残り {mat.count}</span>
                  </button>
                ))}
              </div>
            </div>

          </div>
        )}

        {/* ==================== 💰 お店タブの表示 ==================== */}
        {currentTab === 'shop' && (
          <div className="flex-1 flex flex-col justify-between gap-4">
            
            {/* お客さん対面エリア */}
            <div className="text-center mt-2">
              <div className="w-20 h-20 bg-stone-700 border-4 border-amber-800 rounded-full mx-auto flex items-center justify-center text-3xl shadow-md">
                👤
              </div>
              <h2 className="text-base font-bold text-amber-400 mt-1">{currentCustomer.name}</h2>
              <p className="text-xs text-stone-400">
                要求: <span className="text-purple-400">
                  {RECIPES.find(r => r.id === currentCustomer.wantedPotionId)?.name}
                </span> 
                (手持ち: <span className="font-bold text-white">{inventoryPotions[currentCustomer.wantedPotionId] || 0}本</span>)
              </p>
            </div>

            {/* セリフウィンドウ */}
            <div className="bg-stone-950 border border-stone-800 rounded-xl p-4 min-h-[70px] flex items-center justify-center text-xs text-center leading-relaxed">
              {customerSpeech}
            </div>

            {/* 交渉ガイダンス */}
            <div className="text-[11px] text-center text-amber-500 font-bold h-4">
              {shopMessage}
            </div>

            {/* 🔮 感情スライダー */}
            <div className="bg-stone-950 p-4 border border-stone-800 rounded-xl">
              <div className="flex justify-between text-[9px] text-stone-500 mb-1 font-sans">
                <span>最悪</span>
                <span className="text-amber-500 font-bold">ど真ん中 (大成功)</span>
                <span>最悪</span>
              </div>
              <div className="w-full h-5 bg-stone-900 rounded-full relative overflow-hidden border border-stone-800">
                <div className="absolute top-0 bottom-0 left-[35%] right-[35%] bg-yellow-900/30"></div>
                <div className="absolute top-0 bottom-0 left-[45%] right-[45%] bg-emerald-600/30 border-x border-emerald-500"></div>
                <div className="absolute top-0 bottom-0 w-1 bg-amber-400 shadow-[0_0_6px_#fbbf24]" style={{ left: `${gaugePosition}%` }} />
              </div>
              {/* 連続ヒットインジケーター */}
              <div className="flex justify-center gap-1.5 mt-2">
                {[1, 2, 3].map((step) => (
                  <div key={step} className={`w-2.5 h-2.5 rounded-full border transition-colors ${successCount >= step ? 'bg-emerald-500 shadow-[0_0_4px_#10b981]' : 'bg-stone-800 border-stone-700'}`} />
                ))}
              </div>
            </div>

          </div>
        )}

      </div>

      {/* 🛠️ 最下部：各タブに応じたメインアクションボタン */}
      <div className="w-full max-w-md p-4 bg-stone-950 border-t border-stone-850">
        {currentTab === 'atelier' ? (
          <button
            onClick={handleStir}
            disabled={Object.keys(cauldronMaterials).length === 0}
            className="w-full bg-gradient-to-r from-purple-700 to-purple-800 hover:from-purple-600 hover:to-purple-700 disabled:from-stone-800 disabled:to-stone-850 disabled:text-stone-500 font-bold py-3.5 rounded-xl text-sm shadow-md active:scale-98 transition-all"
          >
            {Object.keys(cauldronMaterials).length === 0 ? "材料を大釜に入れてね" : "🌀 大釜をぐるぐるかき混ぜる！"}
          </button>
        ) : (
          <div>
            {finalPrice === null ? (
              <button
                onClick={handleTapShop}
                disabled={!isMoving || (inventoryPotions[currentCustomer.wantedPotionId] || 0) <= 0}
                className="w-full bg-gradient-to-r from-amber-600 to-amber-700 hover:from-amber-500 hover:to-amber-600 disabled:from-stone-800 disabled:to-stone-850 disabled:text-stone-500 font-bold py-3.5 rounded-xl text-sm shadow-md active:scale-98 transition-all"
              >
                {(inventoryPotions[currentCustomer.wantedPotionId] || 0) <= 0 ? "このポーションの在庫がない！" : "ここだ！という瞬間に対面タップ！"}
              </button>
            ) : (
              <button
                onClick={nextCustomer}
                className="w-full bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-600 font-bold py-3.5 rounded-xl text-sm shadow-md active:scale-98 transition-all animate-pulse"
              >
                ポーションを {finalPrice} G で売却して次へ
              </button>
            )}
          </div>
        )}
      </div>

    </div>
  );
}