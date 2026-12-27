import {ChevronDown, History} from 'lucide-react';

// Static release notes are shared by both builds. Do not store individual progress here.
const updates = [
  ['機甲出場動畫', '選擇獨角獸鋼彈或沙薩比出場時，會播放專屬的 10 秒影片。影片預設靜音，可開啟聲音、跳過或重播。點守護神的圖片也可免費預覽，不會消耗星星或試用機會。'],
  ['全家共用轉盤', '家長只要儲存一次，所有孩子就共用獎項與機率。本機版限同一瀏覽器，私人版可透過同一家長帳號跨裝置同步。星星和抽獎紀錄仍各自保留。「再抽一次」中獎時自動加 9 顆星，舊紀錄尚未使用可領一次。「下次再抽」仍是未中獎。'],
  ['守護神出場', '鹿角金獅、月華九尾、黑甲牛角獅、碧霄龍麟、沙薩比與獨角獸鋼彈都可以收藏。每次只有一隻站在角色正後方。到角色展示廳點「切換守護神」就能免費換一隻，點「休息」可以暫停出場。每隻都有全身展示、局部特寫和可重播的發光動畫。'],
  ['機甲動畫與配色', '沙薩比有三道光環繞身，獨角獸鋼彈會展開裝甲、點亮感應框架並替盾牌充能。兩台各有六種配色，點圖即可免費更換，個人檔案會記住選擇。'],
  ['守護神兌換', '連續三次完整測驗拿到 100 分，可得一張資格。純自評與提前結算部分題目的測驗不計。每個帳號可免費自選一隻，不用滿分資格。其餘每隻需一張資格和 300 顆星，兌換後可加抽一次。免費領取和試用不加抽。舊兌換維持原價，原有兩個位置由鹿角金獅與月華九尾承接。每隻可試用一次，限時 5 分鐘，切換或離開仍會計時。點圖欣賞不會用掉試用機會。'],
  ['測驗題數', '自由測驗與模擬考新增 50 題和 100 題。可選 5、10、15、20、50 或 100 題，範圍內題目不足時會取全部。'],
  ['角色與裝備', '戰士、忍者、魔法師和刺客各有三套完整造型，共 12 種。翠林旅團、赤獅王庭和霜翼龍騎各有專屬服裝和武器。已購買的舊裝備保留購買紀錄，對應套裝可繼續使用。'],
  ['星界夥伴', '4 隻精靈、8 種同伴與十二生肖神話寵物。先免費自選一隻，其他夥伴要達到等級並完成任務。夥伴經驗從零開始，只累計更新後新獲得的學習 XP。任務進度可跨日累積。每類可帶一隻，人物高度是守護神的一半，左側同伴的高度是人物的 140%，神話寵物在右側，精靈在身旁環繞。保留已領取的收藏、夥伴等級及任務進度。'],
  ['升級與每日任務', '等級無上限，越高級需要越多 XP，升級會依難度贈星。每天答對 5 道不同題目得 1 星，完成練習目標得 1 至 6 星，訂正 3 道不同錯題得 3 星，模考至少 10 道計分題且達 90 分得 4 星。每項每天領一次，首次完成可獲得徽章。每個帳號保留最近 100 筆獎勵紀錄。'],
  ['學習經驗值', '首次學會一題錯題可得 10 XP，首次熟記一張閃卡可得 5 XP。同一題或同一張卡重複標記，不會重複發放。'],
  ['進度備份與同步', '本機版可下載個人進度。首次搬移時，從有紀錄的裝置下載，再由家長登入私人雲端版，選擇對應的個人檔案匯入。之後用私人版跨裝置同步。本機版與私人版各自存檔。還原前會顯示進度供核對，若雲端已有較新版本，會先提示處理衝突。'],
] as const;

export function SiteHistory(){
  return <details className="group no-print rounded-2xl border border-indigo-100 bg-white">
    <summary className="flex list-none cursor-pointer items-center gap-2 p-4 text-indigo-950 [&::-webkit-details-marker]:hidden">
      <History className="size-5 text-indigo-600"/>
      <strong>網站更新紀錄</strong>
      <time dateTime="2026-12-27" className="ml-auto text-xs font-semibold text-slate-600">2026 / 12 / 27</time>
      <ChevronDown className="size-4 group-open:rotate-180"/>
    </summary>
    <dl className="divide-y divide-slate-100 px-4 pb-2">
      {updates.map(([name,entry])=><div key={name} className="grid gap-1 py-3 md:grid-cols-[10rem_1fr]">
        <dt className="font-bold text-indigo-800">{name}</dt>
        <dd className="text-sm leading-6 text-slate-700">{entry}</dd>
      </div>)}
    </dl>
  </details>;
}
