// 12/7 캠페인 공유: 휴대폰(카카오톡 등 앱 안 브라우저 포함)에서도 코드를 보내고 받을 수 있게 하는 도구
// - 코드를 압축해 짧게 만든다 (CP2: 압축, CP1: 압축 없음 — 둘 다 읽는다)
// - 보내는 글에 서기용 링크를 넣는다. 서기가 링크를 누르면 조 토론판이 열리며 코드가 바로 들어간다
// - 복사는 클립보드 API → 숨긴 글상자 복사 → 글 선택 순서로 시도한다
window.MDShare = (() => {
  const P1 = "CP1:", P2 = "CP2:";
  const CODE_RE = /CP[12]:[A-Za-z0-9_-]{20,}/g;
  const toB64 = bytes => { let bin = ""; for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  const fromB64 = s => { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; return Uint8Array.from(atob(s), c => c.charCodeAt(0)); };
  async function pipe(bytes, stream){ const out = new Blob([bytes]).stream().pipeThrough(stream); return new Uint8Array(await new Response(out).arrayBuffer()); }
  const canZip = () => typeof CompressionStream === "function" && typeof DecompressionStream === "function";

  async function encode(obj){
    const raw = new TextEncoder().encode(JSON.stringify(obj));
    if (canZip()){ try { return P2 + toB64(await pipe(raw, new CompressionStream("deflate-raw"))); } catch(e){} }
    return P1 + toB64(raw);
  }
  async function decode(code){
    if (code.startsWith(P1)) return JSON.parse(new TextDecoder().decode(fromB64(code.slice(4))));
    if (!canZip()) throw new Error("nozip");
    return JSON.parse(new TextDecoder().decode(await pipe(fromB64(code.slice(4)), new DecompressionStream("deflate-raw"))));
  }
  // 글에서 코드 찾기. 앱이 중간에 줄바꿈·띄어쓰기를 넣어 코드가 끊긴 경우도 한 번 더 찾아 본다
  function find(text){
    const a = String(text || "").match(CODE_RE) || [];
    const b = String(text || "").replace(/\s+/g, "").match(CODE_RE) || [];
    return [...new Set(a.concat(b))];
  }
  const boardLink = (team, code) => new URL("team-board.html", location.href).href.split("#")[0].replace(/\?.*$/, "") + "?team=" + encodeURIComponent(team) + "#" + code;

  function legacyCopy(text){
    const ta = document.createElement("textarea");
    ta.value = text; ta.setAttribute("readonly", ""); ta.style.cssText = "position:fixed;top:0;left:0;width:1px;height:1px;opacity:0;font-size:16px";
    document.body.appendChild(ta); ta.focus(); ta.select(); ta.setSelectionRange(0, text.length);
    let ok = false; try { ok = document.execCommand("copy"); } catch(e){}
    ta.remove(); return ok;
  }
  function selectAll(el){
    if (!el) return;
    if (el.tagName === "TEXTAREA" || el.tagName === "INPUT"){ el.classList.remove("hidden"); el.focus(); el.select(); try { el.setSelectionRange(0, el.value.length); } catch(e){} return; }
    const r = document.createRange(); r.selectNodeContents(el); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
  }
  // 복사: 성공하면 true
  async function copy(text, selectEl, msgEl, okMsg){
    let ok = false;
    try { if (navigator.clipboard && window.isSecureContext){ await navigator.clipboard.writeText(text); ok = true; } } catch(e){}
    if (!ok) ok = legacyCopy(text);
    if (ok){ if (msgEl) msgEl.textContent = okMsg; return true; }
    selectAll(selectEl);
    if (msgEl) msgEl.textContent = "자동 복사가 막혀 글을 선택해 두었습니다. 선택된 글을 길게 눌러 '복사'를 고르세요 (PC는 Ctrl+C).";
    return false;
  }
  const canShare = () => typeof navigator.share === "function";
  // 휴대폰 공유 창(카카오톡 등). 취소하면 "cancel", 공유 창이 없거나 실패하면 "none"
  async function share(text, title){
    if (!canShare()) return "none";
    try { await navigator.share({title: title || "", text}); return "ok"; }
    catch(e){ return e && e.name === "AbortError" ? "cancel" : "none"; }
  }
  // 클립보드에서 읽기 (허용될 때만)
  async function readClipboard(){
    try { if (navigator.clipboard && navigator.clipboard.readText) return await navigator.clipboard.readText(); } catch(e){}
    return null;
  }
  const inApp = () => /KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|Line\//i.test(navigator.userAgent);
  return {encode, decode, find, boardLink, copy, share, canShare, readClipboard, selectAll, inApp, canZip};
})();
