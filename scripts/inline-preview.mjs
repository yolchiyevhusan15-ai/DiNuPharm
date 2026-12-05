// Turns the output of `vite build --config vite.preview.config.ts` into one HTML file.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const [dir, out] = process.argv.slice(2)
let html = readFileSync(join(dir, 'index.html'), 'utf8')
const assets = readdirSync(join(dir, 'assets'))
const js = assets.filter((f) => f.endsWith('.js'))
if (js.length !== 1) throw new Error(`expected one script, found ${js.length}: ${js.join(', ')}`)
const leftovers = assets.filter((f) => !f.endsWith('.js') && !f.endsWith('.css'))
if (leftovers.length) console.warn('not inlined:', leftovers.join(', '))

// A sandboxed preview may refuse localStorage. Fall back to a store kept in window.name,
// which survives the page reload that the language switch performs.
const shim = `(function(){try{var k='__probe';window.localStorage.setItem(k,'1');window.localStorage.removeItem(k);return}catch(e){}
var d={};try{var p=JSON.parse(window.name||'{}');if(p&&typeof p==='object')d=p}catch(e){}
function save(){try{window.name=JSON.stringify(d)}catch(e){}}
var s={getItem:function(k){return Object.prototype.hasOwnProperty.call(d,k)?d[k]:null},setItem:function(k,v){d[k]=String(v);save()},removeItem:function(k){delete d[k];save()},clear:function(){d={};save()},key:function(i){return Object.keys(d)[i]||null}};
Object.defineProperty(s,'length',{get:function(){return Object.keys(d).length}});
try{Object.defineProperty(window,'localStorage',{configurable:true,get:function(){return s}})}catch(e){}})();`

const safe = (code) => code.replace(/<\/script/gi, '<\\/script').replace(/<!--/g, '<\\!--')
let scripts = 0
html = html.replace(/<script type="module"[^>]*src="[^"]*\/assets\/([^"]+\.js)"[^>]*><\/script>/g, (_, file) => {
  scripts++
  return `<script type="module">${safe(readFileSync(join(dir, 'assets', file), 'utf8'))}</script>`
})
let styles = 0
html = html.replace(/<link rel="stylesheet"[^>]*href="[^"]*\/assets\/([^"]+\.css)"[^>]*>/g, (_, file) => {
  styles++
  return `<style>${readFileSync(join(dir, 'assets', file), 'utf8').replace(/<\/style/gi, '<\\/style')}</style>`
})
html = html.replace(/<link rel="modulepreload"[^>]*>/g, '').replace(/<link rel="icon"[^>]*>/g, '')
if (scripts !== 1 || styles < 1) throw new Error(`inlined ${scripts} script(s) and ${styles} stylesheet(s)`)
if (/(src|href)="\/assets\//.test(html)) throw new Error('an asset reference was left in the HTML')
html = html.replace('<head>', `<head>\n    <script>${shim}</script>`)
writeFileSync(out, html)
console.log(`${out}: ${(html.length / 1e6).toFixed(2)} MB`)
