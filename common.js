
const app=document.getElementById("app");
const PRIM="PRIMITIVE!";
const PREFIX="callit-game-";
function esc(v){return String(v==null?"":v).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function rid(n){const a="abcdefghijkmnpqrstuvwxyz23456789";let s="";for(let i=0;i<n;i++)s+=a[Math.floor(Math.random()*a.length)];return s;}
function on(id,ev,fn){const el=document.getElementById(id);if(el)el.addEventListener(ev,fn);return el;}
function other(s){return s==="p1"?"p2":"p1";}
function store(kind,k,v){try{const st=kind==="s"?sessionStorage:localStorage;if(v===undefined)return st.getItem(k);if(v===null)st.removeItem(k);else st.setItem(k,v);}catch(e){return null;}}
