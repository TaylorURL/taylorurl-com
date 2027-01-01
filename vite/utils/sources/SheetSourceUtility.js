// Retries stylesheets that fail to load, which otherwise fail silently, and reloads once if a
// deploy deleted the sheet. Retry addresses carry a token because vercel.json caches 404s.

// Short because it is written into every prerendered page.
export const SHEET_HANDLER = '__sheetLost'

// Matches only the deferred sheet; the <noscript> copy has no media and needs no recovery.
const DEFERRED_SHEET = /<link\b(?=[^>]*\brel="stylesheet")(?=[^>]*\bmedia="print")[^>]*>/g

export function sheetSource() {
  return `(function(){
var ATTEMPTS=2
var WAITS=1
var WAIT_MS=5000
var GUARD='taylorurl:chunk-reload-at'
var GUARD_MS=20000
var TOKEN=Math.random().toString(36).slice(2,8)
function swap(link,attempt){
var href=link.getAttribute('data-sheet')||link.href
var next=document.createElement('link')
next.rel='stylesheet'
if(link.crossOrigin)next.crossOrigin=link.crossOrigin
next.media=link.media||'print'
next.setAttribute('data-sheet',href)
next.setAttribute('onload',"this.media='all'")
next.setAttribute('fetchpriority','high')
next.setAttribute('onerror',${JSON.stringify(SHEET_HANDLER + '(this,')}+attempt+')')
next.href=href+(href.indexOf('?')<0?'?':'&')+'retry='+attempt+'.'+TOKEN
if(!link.parentNode)return
link.parentNode.insertBefore(next,link.nextSibling)
if(link.getAttribute('data-sheet'))link.parentNode.removeChild(link)
else link.removeAttribute('onerror')
}
function spent(){
try{
var last=Number(sessionStorage.getItem(GUARD))
return last!==last||Date.now()-last<GUARD_MS
}catch(ignored){return true}
}
function renew(){
if(spent())return false
try{
sessionStorage.setItem(GUARD,String(Date.now()))
if(!spent())return false
}catch(ignored){return false}
location.reload()
return true
}
function moved(answer){
var tag=document.querySelector('link[rel="modulepreload"][href]')||document.querySelector('script[type="module"][src]')
var address=tag&&(tag.href||tag.src)
if(!address||typeof fetch!=='function'){answer(false);return}
var entry=address.split('?')[0].split('/').pop()
fetch(location.pathname+'?build='+TOKEN,{cache:'no-store'}).then(function(reply){
return reply.ok?reply.text():''
}).then(function(served){
answer(Boolean(served)&&served.indexOf(entry)<0)
},function(){answer(false)})
}
function lost(link){
var href=link.getAttribute('data-sheet')||link.href
moved(function(superseded){
if(superseded&&renew())return
setTimeout(function(){
throw new Error('The page could not load its stylesheet: '+href)
})
})
}
window.${SHEET_HANDLER}=function(link,attempt){
var made=Number(attempt||0)+1
if(!link)return
if(made>ATTEMPTS+WAITS){lost(link);return}
setTimeout(function(){swap(link,made)},made>ATTEMPTS?WAIT_MS:350*made)
}
function watch(node){
if(!node||node.tagName!=='LINK')return
if(String(node.getAttribute('rel')||'').toLowerCase().split(/\\s+/).indexOf('stylesheet')<0)return
if(node.getAttribute('onerror'))return
node.setAttribute('onerror',${JSON.stringify(SHEET_HANDLER + '(this,0)')})
}
if(typeof MutationObserver==='function'&&document.head){
new MutationObserver(function(records){
for(var i=0;i<records.length;i++){
var added=records[i].addedNodes
for(var j=0;j<added.length;j++)watch(added[j])
}
}).observe(document.head,{childList:true,subtree:true})
}
})()`
}

/**
 * Adds onerror to every deferred sheet and puts the handler script before the first one,
 * so the handler exists before any error can fire.
 */
export function sheetRecovery(html) {
  let seen = 0
  return String(html).replace(DEFERRED_SHEET, tag => {
    seen += 1
    const watched = /\bonerror=/.test(tag)
      ? tag
      : tag.replace(/>$/, ` onerror="${SHEET_HANDLER}(this,0)">`)
    return seen === 1 ? `<script>${sheetSource()}</script>${watched}` : watched
  })
}
