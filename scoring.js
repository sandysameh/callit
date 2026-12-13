/* CALL IT scoring: word rules + synonyms, plus an optional meaning model run in the host's browser. */
(function(root){
"use strict";
const STOP=new Set(("a an the my i im i'm id ive is am are was to of and or in on at for with it its be would will like love really "+
  "probably definitely think maybe just so very go going get some any that this they their them he she his her you your me we our "+
  "favorite favourite fav best most thing things something kind type sort lot lots much good great nice always usually").split(" "));

/* Each group: words that mean the same answer. First entry is the canonical form. Multi-word phrases allowed. */
const GROUPS=[
  ["fry","french fry","chip","fries","french fries","chips","frites","potato fry","potato fries"],
  ["soda","pop","soft drink","fizzy drink","coke","cola"],
  ["couch","sofa","settee"],
  ["phone","cellphone","cell phone","mobile","mobile phone","smartphone","iphone","android"],
  ["film","movie","movies","films","cinema"],
  ["tv","television","telly","tv show","show"],
  ["car","auto","automobile","vehicle"],
  ["burger","hamburger","cheeseburger"],
  ["candy","sweets","sweet","chocolate bar"],
  ["cookie","biscuit"],
  ["ice cream","icecream","gelato"],
  ["pasta","spaghetti","noodle","noodles","macaroni","mac and cheese","mac n cheese"],
  ["sushi","sashimi","maki"],
  ["coffee","espresso","latte","cappuccino"],
  ["tea","chai"],
  ["dog","puppy","pup","doggo"],
  ["cat","kitten","kitty"],
  ["mom","mum","mother","mama","mommy"],
  ["dad","father","papa","daddy"],
  ["friend","friends","bestie","bff","best friend","mates","buddies"],
  ["family","fam","relatives"],
  ["beach","seaside","sea","ocean","coast","shore"],
  ["mountain","mountains","hills","hiking"],
  ["sleep","sleeping","nap","rest","bed"],
  ["music","songs","song","spotify"],
  ["money","cash"],
  ["gym","workout","working out","exercise","fitness"],
  ["game","games","gaming","video game","video games","playstation","xbox","nintendo"],
  ["book","books","reading","novel"],
  ["laptop","computer","pc","notebook"],
  ["usa","us","america","united states","the states"],
  ["uk","england","britain","united kingdom","london"],
  ["happy","glad","joyful","cheerful"],
  ["sad","unhappy","down","upset"],
  ["angry","mad","annoyed","furious"],
  ["big","large","huge"],
  ["small","little","tiny"],
  ["yes","yeah","yep","yup","sure","of course","definitely yes"],
  ["no","nope","nah","never"],
  ["chicken","chicken wings","wings","nuggets","fried chicken"],
  ["pizza","pizzas"]
];
const CANON=new Map(); const PHRASES=[];
GROUPS.forEach(g=>{const c=g[0].replace(/\s+/g,"_");g.forEach(w=>{const k=w.toLowerCase();if(k.includes(" "))PHRASES.push([k,c]);else CANON.set(k,c);});});
PHRASES.sort((a,b)=>b[0].length-a[0].length);

function norm(s){return String(s||"").toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g,"").replace(/&/g," and ").replace(/[^a-z0-9\s]/g," ").replace(/\s+/g," ").trim();}
function stem(w){
  if(w.length>5&&w.endsWith("ing"))return w.slice(0,-3);
  if(w.length>4&&w.endsWith("ies"))return w.slice(0,-3)+"y";
  if(w.length>4&&/(ch|sh|x|ss)es$/.test(w))return w.slice(0,-2);
  if(w.length>3&&w.endsWith("s")&&!w.endsWith("ss"))return w.slice(0,-1);
  return w;
}
function canonWord(w){if(CANON.has(w))return CANON.get(w);const s=stem(w);if(CANON.has(s))return CANON.get(s);return s;}
function tokens(s){
  let t=" "+norm(s)+" ";
  PHRASES.forEach(([p,c])=>{t=t.split(" "+p+" ").join(" "+c+" ");});
  const all=t.trim().split(" ").filter(Boolean);
  const keep=all.filter(w=>!STOP.has(w));
  return (keep.length?keep:all).map(canonWord);
}
function lev(a,b){if(a===b)return 0;const m=a.length,n=b.length;if(!m)return n;if(!n)return m;let p=Array.from({length:n+1},(_,j)=>j);for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c;}return p[n];}
function sim(a,b){const L=Math.max(a.length,b.length);return L?1-lev(a,b)/L:1;}
function wordMatch(a,b){if(a===b)return 1;if(a.length<4||b.length<4)return 0;if(a.startsWith(b)||b.startsWith(a))return 0.85;const s=sim(a,b);return s>=0.8?s:0;}

/* Returns {score, why} from words alone. */
function wordScore(guess,answer){
  const ng=norm(guess),na=norm(answer);
  if(!ng||!na)return {score:0,why:"Nothing to compare."};
  if(ng===na)return {score:100,why:"Exact match."};
  const G=Array.from(new Set(tokens(guess))),A=Array.from(new Set(tokens(answer)));
  if(!G.length||!A.length)return {score:0,why:"Nothing to compare."};
  const [S,L]=G.length<=A.length?[G,A]:[A,G];
  const used=new Set(); let sum=0, hits=0;
  S.forEach(w=>{let bj=-1,bs=0;L.forEach((x,j)=>{if(used.has(j))return;const s=wordMatch(w,x);if(s>bs){bs=s;bj=j;}});if(bj>=0){used.add(bj);sum+=bs;hits++;}});
  if(hits===S.length){
    const exact=sum===S.length;
    if(S.length===L.length) return {score:exact?100:Math.round(90+10*(sum/S.length-0.8)/0.2),why:exact?"Same answer.":"Same answer, slightly different spelling."};
    /* Every word of the shorter answer is in the longer one: same core answer, one is just more specific. */
    return {score:exact?90:85,why:"Same answer, one just says a bit more."};
  }
  const s=Math.round(Math.min(85,100*sum/Math.max(S.length,L.length)));
  if(s>0) return {score:s,why:s>=50?"Partly the same answer.":"A small overlap."};
  const whole=sim(ng,na);
  if(whole>=0.8) return {score:Math.round(whole*100),why:"Very close spelling."};
  return {score:0,why:"Different answer."};
}

/* Maps a sentence-embedding cosine similarity to a 0-100 meaning score. */
function meaningFromCosine(c){
  const LO=0.45, HI=0.80;
  if(c>=HI)return 100;
  if(c<=LO)return 0;
  return Math.round(100*(c-LO)/(HI-LO));
}
function whyFor(s){return s>=95?"Same meaning.":s>=75?"Very close in meaning.":s>=45?"Related answers.":s>0?"Loosely related.":"Different answer.";}

/* Combine: the higher of word score and meaning score wins. */
function combine(word,meaning){
  if(meaning==null) return word;
  if(meaning>word.score) return {score:meaning,why:whyFor(meaning)};
  return word;
}

const api={norm,tokens,wordScore,meaningFromCosine,combine,whyFor};
if(typeof module!=="undefined"&&module.exports) module.exports=api; else root.CallItScore=api;
})(typeof window!=="undefined"?window:globalThis);
