// 共用的檔名淨化邏輯：content.js 用 <script> 順序載入，background.js 用 importScripts() 載入

// 公文主旨的原始文字通常是完整的一句話（例如「本校辦理教育部『國中小素養
// 導向之AI素養教學推動計畫』中心學校推廣工作坊，敬請惠允出席人員（差）假
// 登記及人事派代，請查照。」），直接拿來當資料夾/檔名太長又含冗字。
// 精簡規則：取「第一個｢之後、第一個，之前」這段當精簡主旨（這段中間如果
// 還有｣會被拿掉）；抓不到這個模式（沒有｢或後面沒有，）就整句照用。
// 在 background.js 的 computeNames() 統一套用，這樣不管主旨是從編輯頁面
// （extractDocFields）還是歷年公文清單頁（extractHistoricalListFields）
// 抓到的，命名規則都一致。
function refineSubjectFromBrackets(raw) {
  if (!raw) return raw;
  const start = raw.indexOf("「");
  if (start === -1) return raw;
  const halfWidthComma = raw.indexOf(",", start + 1);
  const fullWidthComma = raw.indexOf("，", start + 1);
  const commaIdx =
    halfWidthComma === -1
      ? fullWidthComma
      : fullWidthComma === -1
      ? halfWidthComma
      : Math.min(halfWidthComma, fullWidthComma);
  if (commaIdx === -1) return raw;
  const core = raw.slice(start + 1, commaIdx).replace(/[「」]/g, "").trim();
  return core || raw;
}

// 附件如果伺服器本來就給了有意義的檔名（例如「研習報名表.docx」），就沿用
// 原檔名；只有在原檔名看起來是系統亂給的（download、純數字流水號、hash/UUID、
// 解碼失敗的亂碼等）才退回用「{文號}_附件N」命名（2026-11-30 老師回饋）。
// 傳入含副檔名的檔名（可含路徑，會只取最後一段），回傳不含副檔名的原檔名；
// 判斷為沒有意義時回傳空字串。
function meaningfulAttachmentBaseName(filename) {
  if (!filename) return "";
  let name = String(filename).split(/[\\/]/).pop();
  name = name.replace(/\.[a-zA-Z0-9]+$/, "");
  // Chrome 遇到同名檔案時自動加的「 (1)」不算原檔名的一部分
  name = name.replace(/\s*\(\d+\)$/, "").trim();
  if (!name) return "";
  // 解碼失敗：含替代字元，或 zip 用 Big5 存檔名、被當成 CP437 解出來的亂碼
  // （只有拉丁擴充/框線字元、完全沒有中文字）
  if (/�/.test(name)) return "";
  if (/[À-ÿ─-▟]/.test(name) && !/[一-鿿]/.test(name)) return "";
  // 沒有任何文字（只有數字、符號）：流水號、時間戳記之類
  if (!/[A-Za-z一-鿿]/.test(name)) return "";
  // hash / UUID
  if (/^[0-9a-f_-]{16,}$/i.test(name)) return "";
  // 系統預設名稱或下載程式本身的名稱
  if (
    /^(download|downloadfile|filedownload|getfile|file|attach|attachment|export|untitled|unnamed|noname|document|附件|未命名|未命名文件)[\s\d_-]*$/i.test(
      name
    )
  )
    return "";
  return name;
}

function sanitizeFilePart(str, maxLen) {
  if (!str) return "未命名";
  let s = String(str).replace(/[\r\n\t]+/g, "").trim();
  const map = {
    "\\": "＼",
    "/": "／",
    ":": "：",
    "*": "＊",
    "?": "？",
    '"': "＂",
    "<": "＜",
    ">": "＞",
    "|": "｜",
  };
  s = s.replace(/[\\/:*?"<>|]/g, (c) => map[c] || "_");
  s = s.replace(/\s{2,}/g, " ").trim();
  s = s.replace(/[\s.]+$/g, "");
  if (maxLen && s.length > maxLen) s = s.slice(0, maxLen) + "…";
  return s || "未命名";
}
