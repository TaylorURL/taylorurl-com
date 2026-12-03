/**
 * Returns the inline script that loads the app entry `src`, with recovery for each failure:
 * - a dropped fetch is retried twice at `?retry=n.TOKEN` addresses. The browser caches a failed URL,
 *   and vercel.json marks /assets/ immutable for a year even on a 404, so each page gets its own token;
 * - a chunk deleted by a deploy reloads the page once per tab. The flag clears when a boot succeeds;
 * - a SyntaxError is never retried. If the browser can't compile es2022 the reader is told; otherwise it is thrown;
 * - with no reload left, one more try 5 s later, since short outages last 2-3 s; then the reader is told.
 * `Function` probes the syntax because a literal would break parsing of this script itself.
 * The last button pressed before boot is held for `useEarlyPress`, and any press starts the boot
 * because background tabs may never get an animation frame.
 */
export function bootSource(src) {
  return `(function(){
var entry=${JSON.stringify(src)}
var RELOADED='taylorurl.boot.reload'
var WAIT_MS=5000
var TOO_OLD='This browser is too old to run this page. Its links still work. To use the buttons and forms, update it or open the page in a newer browser.'
var STALLED='This page did not finish loading. Its links still work. To use the buttons and forms, reload the page.'
var attempts=0
var TOKEN=Math.random().toString(36).slice(2,8)
function mark(n){return entry+'?retry='+n+'.'+TOKEN}
function parseFailure(error){return Boolean(error)&&error.name==='SyntaxError'}
function tooOld(){
try{Function('return {}?.a ?? 0');return false}
catch(error){return Boolean(error)&&error.name==='SyntaxError'}
}
function notice(words){
try{
var bar=document.createElement('div')
bar.setAttribute('role','status')
bar.style.cssText='position:fixed;left:0;right:0;top:0;z-index:2147483647;margin:0;padding:12px 16px;background:#111214;color:#ffffff;font:400 14px/1.45 system-ui,-apple-system,Segoe UI,Arial,sans-serif;text-align:center'
bar.textContent=words
document.body.appendChild(bar)
}catch(ignored){}
}
function start(address){
return import(address).catch(function(error){
if(parseFailure(error)||attempts>=2)throw error
attempts+=1
return new Promise(function(resolve){setTimeout(resolve,350*attempts)}).then(function(){
return start(mark(attempts))
})
})
}
function once(){
try{
if(sessionStorage.getItem(RELOADED))return false
sessionStorage.setItem(RELOADED,'1')
return true
}catch(ignored){return false}
}
function done(){try{sessionStorage.removeItem(RELOADED)}catch(ignored){}}
function lost(error){
if(parseFailure(error)){if(tooOld()){notice(TOO_OLD);return}}
else notice(STALLED)
var said=(error&&error.message)||String(error)
return Promise.reject(new Error('The page could not start: '+said))
}
var pressed=null
function hold(event){
var target=event.target
var control=target&&target.closest?target.closest('button,[role="button"]'):null
if(control&&control.tagName!=='A')pressed=control
}
document.addEventListener('click',hold,true)
window.__earlyPress=function(){
document.removeEventListener('click',hold,true)
var control=pressed
pressed=null
return control
}
var begun=false
function boot(){
if(begun)return
begun=true
removeEventListener('pointerdown',boot,true)
removeEventListener('keydown',boot,true)
start(entry).then(done,function(error){
if(parseFailure(error))return lost(error)
if(navigator.onLine!==false&&once()){location.reload();return}
attempts+=1
var late=mark(attempts)
return new Promise(function(resolve){setTimeout(resolve,WAIT_MS)}).then(function(){
return start(late).then(done,lost)
})
})
}
addEventListener('pointerdown',boot,true)
addEventListener('keydown',boot,true)
requestAnimationFrame(function(){requestAnimationFrame(boot)})
})()`
}
