import React, { useMemo, useState } from 'react';
import { deck as allCards } from './deck.js';
import { Sparkles, Layers, Trophy, RotateCcw, ArrowLeft, Users, Info, Search } from 'lucide-react';

const stats = [
  {key:'age', label:'Age', suffix:' yrs', lowerWins:true},
  {key:'experience', label:'Experience', suffix:' yrs'},
  {key:'movies', label:'Movies', suffix:''},
  {key:'highestGrossing', label:'Highest grossing film', suffix:' Cr'},
  {key:'totalCollection', label:'Total collection', suffix:' Cr'}
];
const fmt = (v) => Number(v).toLocaleString('en-IN');
function shuffle(a){const x=[...a];for(let i=x.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[x[i],x[j]]=[x[j],x[i]];}return x;}
function Card({card,back=false,small=false}) {
  if(back) return <div className={`playing-card card-back ${small?'small':''}`}><div className="back-stars">✦ ✧ ✦</div><b>STAR<br/>CARDS</b><span>INDIAN CINEMA DECK</span></div>;
  return <div className={`playing-card ${small?'small':''}`}>
    <div className="card-top"><span>{card.industry}</span><span>{card.id}</span></div>
    <div className={`portrait ${card.gender==='Female'?'f':'m'}`}><div className="portrait-glow">✦</div><div className="silhouette"><div className="head"/><div className="body"/></div><small>ORIGINAL FICTIONAL CHARACTER</small></div>
    <h3>{card.name}</h3><p className="card-sub">{card.gender} · Fictional star</p>
    <div className="stats">{stats.map(s=><div className="stat" key={s.key}><span>{s.label}</span><b>{fmt(card[s.key])}{s.suffix}</b></div>)}</div>
    <div className="card-footer">STAR CARDS <span>✦</span></div>
  </div>;
}
export default function App(){
 const [screen,setScreen]=useState('home');
 const [hands,setHands]=useState([[],[]]);
 const [turn,setTurn]=useState(0);
 const [round,setRound]=useState(1);
 const [chosen,setChosen]=useState(null);
 const [message,setMessage]=useState('');
 const [winner,setWinner]=useState(null);
 const [history,setHistory]=useState([]);
 const [filter,setFilter]=useState('All');
 const [search,setSearch]=useState('');
 const [showRules,setShowRules]=useState(false);
 const industries=useMemo(()=>['All',...new Set(allCards.map(c=>c.industry))],[ ]);
 const start=()=>{const s=shuffle(allCards);setHands([s.slice(0,26),s.slice(26)]);setTurn(0);setRound(1);setChosen(null);setWinner(null);setHistory([]);setMessage('Player 1 chooses a stat.');setScreen('game');};
 const play=(key)=>{
   if(chosen || !hands[0].length || !hands[1].length) return;
   const a=hands[0][0],b=hands[1][0],stat=stats.find(s=>s.key===key);
   const p1=stat.lowerWins ? a[key]<b[key] : a[key]>b[key];
   const tie=a[key]===b[key];
   const next=[hands[0].slice(1),hands[1].slice(1)];
   let won=null;
   if(tie){next[turn].push(a,b);won=turn;}
   else {won=p1?0:1;next[won].push(a,b);}
   setChosen({key,a,b,winner:won,tie});
   setHands(next);
   setHistory(h=>[{round,stat:stat.label,winner:tie?'Tie':`Player ${won+1}`,a:a.name,b:b.name},...h].slice(0,8));
   setMessage(tie?`Tie! Player ${turn+1} keeps the cards.`:`Player ${won+1} wins the round!`);
   if(next[0].length===0 || next[1].length===0) setWinner(next[0].length===0?1:0);
 };
 const nextRound=()=>{setChosen(null);setTurn(w=>chosen?.tie?w:chosen?.winner??0);setRound(r=>r+1);setMessage(`Player ${(chosen?.tie?turn:chosen?.winner??0)+1} chooses a stat.`);};
 const reset=()=>{setScreen('home');setChosen(null);setWinner(null);};
 const filtered=allCards.filter(c=>(filter==='All'||c.industry===filter)&&(`${c.name} ${c.industry}`.toLowerCase().includes(search.toLowerCase())));
 return <div className="app"><header><div className="brand-mark">✦</div><div><div className="brand">STAR CARDS</div><div className="tagline">THE INDIAN CINEMA TRUMP GAME</div></div><button className="icon-btn" onClick={()=>setShowRules(v=>!v)} aria-label="How to play"><Info/></button></header>
 {screen==='home'&&<main className="hero">
   <div className="eyebrow"><Sparkles size={15}/> A DECK OF 52 FICTIONAL STARS</div><h1>Choose your star.<br/><em>Own the round.</em></h1><p className="intro">A classic trump-card battle inspired by the energy of Indian cinema. Pick a statistic, beat your opponent and collect the deck.</p>
   <div className="hero-cards"><div className="float-card one"><Card card={allCards[5]} small/></div><div className="float-card two"><Card card={allCards[21]} small/></div><div className="hero-orbit">✦</div></div>
   <div className="actions"><button className="primary" onClick={start}> <Sparkles size={18}/> PLAY LOCAL 2 PLAYER</button><button className="secondary" onClick={()=>setScreen('deck')}><Layers size={18}/> BROWSE THE DECK</button><button className="text-btn" onClick={()=>setShowRules(v=>!v)}>How to play <span>↗</span></button></div>
   <div className="feature-row"><div><b>52</b><span>CHARACTERS</span></div><div><b>5</b><span>STAT CATEGORIES</span></div><div><b>2</b><span>PLAYERS</span></div></div>
   <p className="disclaimer">All characters, names and statistics in this prototype are fictional. No real actors or movie characters are depicted.</p>
 </main>}
 {screen==='deck'&&<main className="content"><button className="back" onClick={()=>setScreen('home')}><ArrowLeft size={17}/> Back</button><div className="section-head"><div><div className="eyebrow">THE COLLECTION</div><h2>Deck browser</h2><p>Explore all 52 fictional stars.</p></div><span className="count">{filtered.length} CARDS</span></div><div className="search"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search characters or industries"/></div><div className="filters">{industries.map(x=><button key={x} className={filter===x?'active':''} onClick={()=>setFilter(x)}>{x}</button>)}</div><div className="deck-grid">{filtered.map(c=><div className="deck-item" key={c.id}><Card card={c}/></div>)}</div></main>}
 {screen==='game'&&<main className="content game"><div className="game-head"><button className="back" onClick={reset}><ArrowLeft size={17}/> Exit</button><div className="round">ROUND <b>{round}</b></div><button className="reset" onClick={start}><RotateCcw size={16}/> Restart</button></div>
   {winner!==null?<div className="winner-panel"><Trophy size={44}/><div className="eyebrow">MATCH COMPLETE</div><h2>Player {winner+1} wins!</h2><p>All cards have been collected.</p><button className="primary" onClick={start}>PLAY AGAIN</button><button className="secondary" onClick={reset}>HOME</button></div>:<>
   <div className="scoreboard"><div className={turn===0?'current':''}><Users/><span>PLAYER 1</span><b>{hands[0].length}</b><small>cards</small></div><div className="vs">VS</div><div className={turn===1?'current':''}><Users/><span>PLAYER 2</span><b>{hands[1].length}</b><small>cards</small></div></div>
   <div className="turn-banner">{message}</div>
   {chosen?<><div className="battle"><div><label>PLAYER 1</label><Card card={chosen.a}/></div><div className="versus">VS</div><div><label>PLAYER 2</label><Card card={chosen.b}/></div></div><div className="result-box"><b>{chosen.tie?'ROUND TIED':`PLAYER ${chosen.winner+1} TAKES THE ROUND`}</b><p>{stats.find(s=>s.key===chosen.key).label}: {fmt(chosen.a[chosen.key])} vs {fmt(chosen.b[chosen.key])}</p><button className="primary" onClick={nextRound}>NEXT ROUND</button></div></>:<><div className="battle"><div><label>PLAYER 1 · ACTIVE CARD</label><Card card={hands[0][0]}/></div><div className="versus">VS</div><div><label>PLAYER 2 · ACTIVE CARD</label><Card card={hands[1][0]}/></div></div><div className="choose"><h3>Player {turn+1}: choose a stat</h3><p>Higher value wins, except for Age where the lower value wins.</p><div className="stat-buttons">{stats.map(s=><button key={s.key} onClick={()=>play(s.key)}><span>{s.label}</span><b>{fmt(hands[turn][0][s.key])}{s.suffix}</b></button>)}</div></div></>}
   <div className="history"><b>RECENT ROUNDS</b>{history.length?history.slice(0,3).map((h,i)=><div key={i}><span>#{h.round} · {h.stat}</span><strong>{h.winner}</strong></div>):<p>Round results will appear here.</p>}</div>
   </>}
 </main>}
 {showRules&&<div className="modal-shade" onClick={()=>setShowRules(false)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setShowRules(false)}>×</button><div className="eyebrow">QUICK RULES</div><h2>How to play</h2><ol><li>Two players receive 26 cards each.</li><li>The active player chooses one of five stats.</li><li>The higher value wins. For Age, the lower value wins.</li><li>The winner collects both cards and chooses the next stat.</li><li>A tie returns both cards to the choosing player.</li><li>The player who collects all 52 cards wins.</li></ol><p className="disclaimer">This is a local, same-device prototype. Online rooms and synchronized private hands are a later milestone.</p></div></div>}
 <footer><span>STAR CARDS</span><span>BUILT FOR THE LOVE OF THE GAME ✦</span></footer></div>;
}
