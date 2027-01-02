import React, { useEffect, useMemo, useRef, useState } from 'react';
import { supabase, supabaseConfigured } from './lib/supabase.js';
import { deck as allCards } from './deck.js';
import { Sparkles, Layers, Trophy, RotateCcw, ArrowLeft, Users, Info, Search } from 'lucide-react';

const stats = [
  {key:'age', label:'Age', suffix:' yrs', lowerWins:true},
  {key:'experience', label:'Experience', suffix:' yrs'},
  {key:'movies', label:'Movies', suffix:''},
  {key:'highestGrossing', label:'Top grosser', suffix:' Cr'},
  {key:'totalCollection', label:'Total collection', suffix:' Cr'}
];
const fmt = (v) => Number(v).toLocaleString('en-IN');
const onlineStatKeys = {age:'age',experience_years:'experience',total_movies:'movies',highest_movie_collection:'highestGrossing',total_collection:'totalCollection'};
const getOnlineStat = (value) => stats.find(stat=>stat.key===value || stat.key===onlineStatKeys[value]);
function playGameSound(type){
 try{
  const A=window.AudioContext||window.webkitAudioContext;if(!A)return;
  const c=new A(),start=c.currentTime,master=c.createGain();
  master.gain.setValueAtTime(.72,start);master.connect(c.destination);
  const tone=(hz,at,duration,volume=.12,wave='sine',endHz=hz)=>{
   const o=c.createOscillator(),g=c.createGain();o.type=wave;
   o.frequency.setValueAtTime(hz,at);if(endHz!==hz)o.frequency.exponentialRampToValueAtTime(Math.max(1,endHz),at+duration);
   g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(volume,at+.035);
   g.gain.exponentialRampToValueAtTime(.0001,at+duration);
   o.connect(g);g.connect(master);o.start(at);o.stop(at+duration+.02);
  };
  const chord=(frequencies,at,duration,volume=.045)=>{
   frequencies.forEach((hz,i)=>tone(hz,at,duration,volume/(i===0?1:1.35),'sine'));
  };
  if(type==='select'){
   tone(660,start,.16,.055,'triangle');tone(880,start+.11,.2,.06,'triangle');
  }else if(type==='roundWin'){
   tone(523,start,.34,.09,'triangle');tone(659,start+.19,.38,.085,'triangle');
   tone(784,start+.39,.52,.10,'triangle');chord([1047,1319],start+.62,.62,.055);
   tone(1568,start+.9,.5,.045,'sine');
  }else if(type==='roundLose'){
   // Deliberately unmistakable loss cue: low, dissonant descending buzzer.
   tone(220,start,.42,.13,'sawtooth',165);tone(196,start+.28,.48,.12,'sawtooth',130);
   chord([110,138.6,164.8],start+.62,.72,.065);
   tone(98,start+1.05,.72,.12,'square',65);
  }else if(type==='victory'){
   tone(392,start,.42,.11,'triangle');tone(523,start+.25,.48,.10,'triangle');
   chord([523,659,784],start+.58,.82,.065);
   tone(784,start+.83,.72,.105,'triangle');tone(1047,start+1.12,.95,.11,'sine');
   chord([784,988,1175,1568],start+1.45,1.25,.07);
   tone(1568,start+1.82,.9,.055,'sine');
  }else{
   tone(440,start,.48,.10,'triangle',370);tone(370,start+.32,.55,.09,'sawtooth',311);
   tone(311,start+.67,.62,.085,'triangle',233);tone(233,start+1.02,.95,.095,'sine',175);
   chord([175,208,262],start+1.38,.95,.045);
  }
  const duration=type==='victory'?3.0:type==='defeat'?2.65:type==='roundWin'?1.65:type==='roundLose'?2.0:.5;
  window.setTimeout(()=>c.close().catch(()=>{}),duration*1000+250);
 }catch(e){}
}
function shuffle(a){const x=[...a];for(let i=x.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[x[i],x[j]]=[x[j],x[i]];}return x;}
function ArtworkStatButtons({card,disabled,onSelect,highlightedStat}) {
 const rows=[
  {key:'age',label:'AGE',icon:'▦',value:fmt(card.age),top:28.2,height:10.2},
  {key:'experience',label:'EXPERIENCE',icon:'▣',value:`${fmt(card.experience)} Years`,top:37.5,height:10.2},
  {key:'movies',label:'MOVIES',icon:'▰',value:fmt(card.movies),top:46.8,height:10.2},
  {key:'totalCollection',label:'COLLECTION',icon:'◉',value:`₹${fmt(card.totalCollection)} Cr`,top:56.1,height:10.2},
  {key:'highestGrossing',label:'TOP GROSSER',icon:'▧',value:`₹${fmt(card.highestGrossing)} Cr`,detail:card.highestMovie||'Title pending',top:65.4,height:11.8}
 ];
 return <div className="artwork-stat-layer">
  <img src={card.portrait} alt={`${card.name} ${card.cardCode||card.id} Star Cards artwork`} loading="lazy" />
  <div role="group" aria-label="Choose one of the five card statistics" className="artwork-stat-overlay">
   {rows.map(row=><button key={row.key} type="button" disabled={disabled||!onSelect} aria-label={`Choose ${row.label}: ${row.value}${row.detail?`, ${row.detail}`:''}`} onClick={()=>onSelect?.(row.key)} style={{top:`${row.top}%`,height:`${row.height}%`}} className={`artwork-stat-target ${row.key==='highestGrossing'?'is-top-grosser':''} ${highlightedStat===row.key?'is-selected':''}`}>
    <span className="artwork-stat-icon" aria-hidden="true">{row.icon}</span>
    <span className="artwork-stat-label">{row.label}</span>
    <span className="artwork-stat-value-wrap"><strong className="artwork-stat-value">{row.value}</strong>{row.detail&&<em className="artwork-stat-detail">({row.detail})</em>}</span>
   </button>)}
  </div>
 </div>;
}
function Card({card,back=false,small=false,selectable=false,disabled=false,onSelect,highlightedStat=null,winningCard=false,artworkOnly=false,cleanArtwork=false}) {
  if(cleanArtwork) return <div className={`deck-artwork clean-battle-artwork ${winningCard?'artwork-round-winner':''}`}><img src={card.portrait} alt={`${card.name} ${card.cardCode||card.id} Star Cards artwork`} loading="lazy" /></div>;
  if(artworkOnly) return <div className={`deck-artwork ${highlightedStat?'has-selected-stat':''} ${winningCard?'artwork-round-winner':''}`}><ArtworkStatButtons card={card} disabled={true} highlightedStat={highlightedStat}/></div>;
  if(selectable && card?.portrait) return <div className={`deck-artwork interactive-artwork ${highlightedStat?'has-selected-stat':''} ${winningCard?'artwork-round-winner':''}`} style={{position:'relative',width:'100%'}}>
    <ArtworkStatButtons card={card} disabled={disabled} onSelect={onSelect} highlightedStat={highlightedStat}/>
  </div>;
  if(back) return <div className={`playing-card card-back ${small?'small':''}`}><div className="back-stars">✦ ✧ ✦</div><b>STAR<br/>CARDS</b><span>INDIAN CINEMA DECK</span></div>;
  return <div className={`playing-card ${small?'small':''} ${selectable?'selectable-card':''} ${winningCard?'card-round-winner':''}`}>
    <div className="card-top"><span>{card.industry}</span><span>{card.id}</span></div>
    <div className={`portrait ${card.gender==='Female'?'f':'m'}`}><img className="portrait-image" src={card.portrait} alt={`Illustrated portrait of ${card.name}`} loading="lazy" onLoad={e=>e.currentTarget.parentElement.classList.add('has-image')} onError={e=>{e.currentTarget.style.display='none';}}/><div className="portrait-glow">✦</div><div className="silhouette"><div className="head"/><div className="body"/></div><small>PORTRAIT ARTWORK COMING SOON</small></div>
    <h3 className="card-name">{card.name}</h3>
    {!small&&<div className="stats">{stats.map(s=>selectable?<button type="button" className={`stat stat-choice ${highlightedStat===s.key?"stat-revealed":""}`} key={s.key} disabled={disabled||small} onClick={()=>onSelect?.(s.key)} aria-label={`Choose ${s.label}: ${fmt(card[s.key])}`}><span className={s.key==='highestGrossing'?'stat-film':''}>{s.key==='highestGrossing'?`Top grosser: ${card.highestMovie||'Title pending'}`:s.label}</span><b>{fmt(card[s.key])}{s.suffix}</b></button>:<div className={`stat ${highlightedStat===s.key?"stat-revealed":""}`} key={s.key}><span className={s.key==='highestGrossing'?'stat-film':''}>{s.key==='highestGrossing'?`Top grosser: ${card.highestMovie||'Title pending'}`:s.label}</span><b>{fmt(card[s.key])}{s.suffix}</b></div>)}</div>}
    <div className="card-footer">STAR CARDS <span>✦</span></div>
  </div>;
}
export default function App(){
 const [restoredLocalGame]=useState(()=>{
   try{
     const raw=window.localStorage.getItem('star-cards-local-game');
     if(!raw)return null;
     const saved=JSON.parse(raw);
     return saved?.version===1 && Array.isArray(saved.hands) && saved.hands.length===2 && saved.hands.every(hand=>Array.isArray(hand)) ? saved : null;
   }catch{return null;}
 });
 const [screen,setScreen]=useState(restoredLocalGame?'game':'home');
 const [localMode,setLocalMode]=useState(!!restoredLocalGame);
 const [hands,setHands]=useState(()=>restoredLocalGame?.hands||[[],[]]);
 const [turn,setTurn]=useState(()=>restoredLocalGame?.turn??0);
 const [round,setRound]=useState(()=>restoredLocalGame?.round??1);
 const [chosen,setChosen]=useState(()=>restoredLocalGame?.chosen??null);
 const [message,setMessage]=useState(()=>restoredLocalGame?.message||'');
 const [winner,setWinner]=useState(()=>restoredLocalGame?.winner??null);
 const [history,setHistory]=useState(()=>restoredLocalGame?.history||[]);
 const [filter,setFilter]=useState('All');
 const [search,setSearch]=useState('');
 useEffect(()=>{
   try{
     if(screen==='game' && localMode){
       window.localStorage.setItem('star-cards-local-game',JSON.stringify({version:1,hands,turn,round,chosen,message,winner,history}));
     }else if(screen==='home'){
       window.localStorage.removeItem('star-cards-local-game');
     }
   }catch{/* Resume support is optional when browser storage is unavailable. */}
 },[screen,localMode,hands,turn,round,chosen,message,winner,history]);
 const [showRules,setShowRules]=useState(false);
 const [soundEnabled,setSoundEnabled]=useState(()=>{
   try{return window.localStorage.getItem('star-cards-sound-enabled')!=='false';}
   catch{return true;}
 });
 useEffect(()=>{
   try{window.localStorage.setItem('star-cards-sound-enabled',String(soundEnabled));}
   catch{/* Sound preference persistence is optional when storage is unavailable. */}
 },[soundEnabled]);
 const [session,setSession]=useState(null);
 const [authMode,setAuthMode]=useState('signin');
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [username,setUsername]=useState('');
 const [onlineBusy,setOnlineBusy]=useState(false);
 const [onlineError,setOnlineError]=useState('');
 const [matchHistory,setMatchHistory]=useState([]);
 const [matchStats,setMatchStats]=useState(null);
 const [historyBusy,setHistoryBusy]=useState(false);
 const [historyError,setHistoryError]=useState('');
 const [roomCode,setRoomCode]=useState('');
 const [room,setRoom]=useState(null);
 const [roomPlayers,setRoomPlayers]=useState([]);
 const [onlineStatus,setOnlineStatus]=useState('waiting');
 const [onlineGame,setOnlineGame]=useState(null);
 const [onlineCards,setOnlineCards]=useState([]);
 const [onlineRoundResult,setOnlineRoundResult]=useState(null);
 const [onlineRoundBusy,setOnlineRoundBusy]=useState(false);
 const onlineRefreshRef=useRef({running:false,pending:false});
 const skipRoomRestoreRef=useRef(false);
 const lastOnlineSoundRef=useRef({gameId:null,roundNumber:0});
 const lastMatchEndSoundRef=useRef({gameId:null,played:false});
 const loadOnlineGame=async()=>{
   if(skipRoomRestoreRef.current || !room?.id || !session?.user?.id) return;
   // Serialize realtime and fallback refreshes so stale responses cannot overwrite newer turns.
   if(onlineRefreshRef.current.running){onlineRefreshRef.current.pending=true;return;}
   onlineRefreshRef.current.running=true;
   try{
     do{
       onlineRefreshRef.current.pending=false;
       const {data:gameData,error:gameError}=await supabase.from('games').select('id,status,current_turn,round_number,winner_id').eq('room_id',room.id).maybeSingle();
       if(gameError)throw gameError;
       if(!gameData)continue;
       const [{data:handData,error:handError},{data:roundData,error:roundError}]=await Promise.all([
         supabase.from('player_hands').select('card_position,celebrity:celebrities(id,name,gender,industry,age,experience_years,total_movies,highest_movie,highest_movie_collection,total_collection)').eq('game_id',gameData.id).eq('player_id',session.user.id).order('card_position'),
         supabase.from('game_rounds').select('round_number,selected_stat,round_results,winner_id').eq('game_id',gameData.id).order('round_number',{ascending:false}).limit(1).maybeSingle()
       ]);
       if(handError)throw handError;
       if(roundError)throw roundError;
       // An in-flight poll must never reopen a game after the player exits.
       if(skipRoomRestoreRef.current)return;
       // Play one final match-result tone on each player's own device.
       if(gameData.status==='finished' && lastMatchEndSoundRef.current.gameId!==gameData.id){
         lastMatchEndSoundRef.current={gameId:gameData.id,played:true};
         if(soundEnabled)playGameSound(gameData.winner_id===session?.user?.id?'victory':'defeat');
       }
       // Play round-result sounds for non-final rounds only.
       if(lastOnlineSoundRef.current.gameId!==gameData.id){
         lastOnlineSoundRef.current={gameId:gameData.id,roundNumber:roundData?.round_number||0};
       }else if(gameData.status!=='finished' && roundData?.round_number && roundData.round_number>lastOnlineSoundRef.current.roundNumber){
         lastOnlineSoundRef.current.roundNumber=roundData.round_number;
         if(soundEnabled){
           const roundWinnerId=String(roundData.winner_id||'').toLowerCase();
           const thisPlayerId=String(session?.user?.id||'').toLowerCase();
           playGameSound(roundWinnerId && roundWinnerId===thisPlayerId?'roundWin':'roundLose');
         }
       }
       setOnlineGame(gameData);
       setOnlineCards((handData||[]).map(row=>{const c=row.celebrity;const localCard=allCards.find(card=>card.name===c.name);return {...c,id:localCard?.id||c.id,cardCode:localCard?.cardCode,highestMovie:c.highest_movie,portrait:localCard?.portrait,experience:c.experience_years,movies:c.total_movies,highestGrossing:c.highest_movie_collection,totalCollection:c.total_collection};}));
       setOnlineRoundResult(roundData||null);
       setScreen('onlineGame');
     }while(onlineRefreshRef.current.pending);
   }finally{onlineRefreshRef.current.running=false;}
 };
 const submitOnlineStat=async(key)=>{
   if(!onlineGame || onlineRoundBusy)return;
   setOnlineError('');setOnlineRoundBusy(true);
   const dbStat=({age:'age',experience:'experience_years',movies:'total_movies',highestGrossing:'highest_movie_collection',totalCollection:'total_collection'})[key];
   try{
     const {data,error}=await supabase.rpc('play_game_round',{p_game_id:onlineGame.id,p_selected_stat:dbStat});
     if(error)throw error;
     // Confirmation sound for the player who selected the statistic.
     if(soundEnabled)playGameSound('select');
     setOnlineRoundResult(data);
     await loadOnlineGame();
   }catch(error){setOnlineError(error.message||'Could not play this round.');}
   finally{setOnlineRoundBusy(false);}
 };
 useEffect(()=>{
   if(!supabaseConfigured) return;
   supabase.auth.getSession().then(({data})=>setSession(data.session));
   const {data:{subscription}}=supabase.auth.onAuthStateChange((event,nextSession)=>{setSession(nextSession);if(event==='PASSWORD_RECOVERY'){setPassword('');setOnlineError('Choose a new password for your account.');setAuthMode('update-password');setScreen('auth');}});
   return ()=>subscription.unsubscribe();
 },[]);
 // Restore an in-progress room after refresh unless this player explicitly exited it.
 useEffect(()=>{
   if(!session?.user?.id || !supabase || room?.id || skipRoomRestoreRef.current) return;
   let active=true;
   (async()=>{
     try{
       const {data:membership,error:membershipError}=await supabase
         .from('room_players')
         .select('room_id,joined_at')
         .eq('player_id',session.user.id)
         .order('joined_at',{ascending:false})
         .limit(1)
         .maybeSingle();
       if(membershipError)throw membershipError;
       if(!active || !membership?.room_id)return;
       const exitKey='star-cards-exited-room:'+session.user.id+':'+membership.room_id;
       if(window.localStorage.getItem(exitKey)==='1')return;
       const {data:roomData,error:roomError}=await supabase
         .from('game_rooms')
         .select('id,room_code,status,host_id,created_at')
         .eq('id',membership.room_id)
         .maybeSingle();
       if(roomError)throw roomError;
       if(!active || !roomData || !['waiting','playing','finished'].includes(roomData.status))return;
       setRoom(roomData);
       setRoomCode(roomData.room_code||'');
       setOnlineStatus(roomData.status);
       setScreen(roomData.status==='playing'||roomData.status==='finished'?'onlineGame':'lobby');
     }catch(error){
       if(active)setOnlineError(error.message||'Could not restore your previous game.');
     }
   })();
   return ()=>{active=false;};
 },[session?.user?.id,room?.id]);
 useEffect(()=>{
   if(!session || !room?.id || !supabase) return;
   let active=true;
   let roomRefreshBusy=false;
   let gameRefreshBusy=false;
   const refreshRoom=async()=>{
     if(roomRefreshBusy)return;
     roomRefreshBusy=true;
     try{
       const [{data:roomData,error:roomError},{data:playersData,error:playersError}]=await Promise.all([
         supabase.from('game_rooms').select('id,room_code,status,host_id').eq('id',room.id).maybeSingle(),
         supabase.from('room_players').select('player_id,seat_number,is_ready').eq('room_id',room.id).order('seat_number')
       ]);
       if(!active)return;
       if(roomError)throw roomError;
       if(playersError)throw playersError;
       if(roomData){
         setRoom(roomData);setOnlineStatus(roomData.status);
         if(roomData.status==='playing')await loadOnlineGame();
       }
       setRoomPlayers(playersData||[]);
     }catch(error){if(active)setOnlineError(error.message||'Could not refresh the room.');}
     finally{roomRefreshBusy=false;}
   };
   const refreshGame=async()=>{
     if(gameRefreshBusy || !active)return;
     gameRefreshBusy=true;
     try{await loadOnlineGame();}
     catch(error){if(active)setOnlineError(error.message||'Could not refresh the game.');}
     finally{gameRefreshBusy=false;}
   };
   refreshRoom();
   const pollId=window.setInterval(()=>{if(active)refreshGame();},2500);
   const channel=supabase.channel('star-cards-room-'+room.id)
     .on('postgres_changes',{event:'*',schema:'public',table:'room_players',filter:'room_id=eq.'+room.id},refreshRoom)
     .on('postgres_changes',{event:'UPDATE',schema:'public',table:'game_rooms',filter:'id=eq.'+room.id},refreshRoom)
     .on('postgres_changes',{event:'UPDATE',schema:'public',table:'games',filter:'room_id=eq.'+room.id},refreshGame)
     .on('postgres_changes',{event:'INSERT',schema:'public',table:'game_rounds'},refreshGame)
     .subscribe();
   return ()=>{active=false;window.clearInterval(pollId);supabase.removeChannel(channel);};
 },[session,room?.id]);
 const industries=useMemo(()=>['All',...new Set(allCards.map(c=>c.industry))],[ ]);
 const start=()=>{setLocalMode(false);const s=shuffle(allCards);setHands([s.slice(0,26),s.slice(26)]);setTurn(0);setRound(1);setChosen(null);setWinner(null);setHistory([]);setMessage('Player 1 chooses a stat.');setScreen('game');};
 const startLocal=()=>{setLocalMode(true);const s=shuffle(allCards);setHands([s.slice(0,26),s.slice(26)]);setTurn(0);setRound(1);setChosen(null);setWinner(null);setHistory([]);setMessage('Your turn — choose a statistic.');setScreen('game');};
 const play=(key)=>{
   if(chosen || !hands[0].length || !hands[1].length) return;
   if(!stats.some(s=>s.key===key)) return;
   if(soundEnabled)playGameSound('select');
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
   setMessage(tie?(localMode?'Tie! You keep the cards.':`Tie! Player ${turn+1} keeps the cards.`):(localMode?(won===0?'You win the round!':'Computer wins the round!'):`Player ${won+1} wins the round!`));
   if(soundEnabled)playGameSound(tie?'select':won===turn?'roundWin':'roundLose');
   if(next[0].length===0 || next[1].length===0) setWinner(next[0].length===0?1:0);
 };
 const nextRound=()=>{setChosen(null);setTurn(w=>chosen?.tie?w:chosen?.winner??0);setRound(r=>r+1);setMessage(localMode?((chosen?.tie?turn:chosen?.winner??0)===0?'Your turn — choose a statistic.':'Computer is choosing a statistic…'):`Player ${(chosen?.tie?turn:chosen?.winner??0)+1} chooses a stat.`);};
 const reset=()=>{setScreen('home');setChosen(null);setWinner(null);setLocalMode(false);};
 useEffect(()=>{if(screen!=='game'||!localMode||turn!==1||chosen||winner!==null||!hands[0].length||!hands[1].length)return;const timer=window.setTimeout(()=>{const human=hands[0][0],cpu=hands[1][0];const best=stats.map(st=>({key:st.key,score:st.lowerWins?(cpu[st.key]<human[st.key]?1:0):(cpu[st.key]>human[st.key]?1:0)})).sort((a,b)=>b.score-a.score)[0];play(best.key);},850);return()=>window.clearTimeout(timer);},[screen,localMode,turn,chosen,winner,hands]);
 const resendConfirmation=async()=>{
   if(!email.trim()){setOnlineError('Enter your email address first.');return;}
   setOnlineError('');setOnlineBusy(true);
   try{
     const {error}=await supabase.auth.resend({type:'signup',email:email.trim(),options:{emailRedirectTo:'https://star-cards.pages.dev'}});
     if(error)throw error;
     setOnlineError('A new verification email has been sent. Open it on the same device and browser where you use Star Cards.');
   }catch(error){setOnlineError(error.message||'Could not resend the verification email.');}
   finally{setOnlineBusy(false);}
 };
 const requestPasswordReset=async()=>{
   if(!email.trim()){setOnlineError('Enter your account email address first.');return;}
   setOnlineError('');setOnlineBusy(true);
   try{
     const {error}=await supabase.auth.resetPasswordForEmail(email.trim(),{redirectTo:'https://star-cards.pages.dev'});
     if(error)throw error;
     setOnlineError('If an account exists for that email, a password-reset link has been sent. Check your inbox.');
   }catch(error){setOnlineError(error.message||'Could not send the password-reset email.');}
   finally{setOnlineBusy(false);}
 };
 const saveNewPassword=async(e)=>{
   e.preventDefault();setOnlineError('');
   if(password.length<6){setOnlineError('Your new password must be at least 6 characters.');return;}
   setOnlineBusy(true);
   try{
     const {error}=await supabase.auth.updateUser({password});
     if(error)throw error;
     setPassword('');setAuthMode('signin');setOnlineError('Your password has been changed. You can now sign in with your new password.');setScreen('auth');
   }catch(error){setOnlineError(error.message||'Could not update your password. Please request a new reset link.');}
   finally{setOnlineBusy(false);}
 };
 const continueAsGuest=async()=>{
   setOnlineError('');setOnlineBusy(true);
   try{
     const {data,error}=await supabase.auth.signInAnonymously({options:{data:{username:'Guest'}}});
     if(error)throw error;
     if(!data.session?.user)throw new Error('Guest sign-in did not create a player session. Please try again.');
     setSession(data.session);
     setScreen('online');
   }catch(error){
     setOnlineError(error.message||'Guest access is unavailable. Please try again.');
   }finally{setOnlineBusy(false);}
 };
 const signInWithGoogle=async()=>{
   setOnlineError('');setOnlineBusy(true);
   try{
     const {error}=await supabase.auth.signInWithOAuth({provider:'google',options:{redirectTo:window.location.origin,queryParams:{prompt:'select_account'}}});
     if(error)throw error;
   }catch(error){setOnlineError(error.message||'Google sign-in could not be started.');setOnlineBusy(false);}
 };
 const signInOrRegister=async(e)=>{
   e.preventDefault();setOnlineError('');setOnlineBusy(true);
   try{
     if(authMode==='signup'){
       const {error}=await supabase.auth.signUp({email,password,options:{data:{username:username.trim()||email.split('@')[0]},emailRedirectTo:'https://star-cards.pages.dev'}});
       if(error)throw error;
       setOnlineError('Account created. If email confirmation is enabled, check your inbox, then sign in.');
       setAuthMode('signin');
     }else{
       const {error}=await supabase.auth.signInWithPassword({email,password});
       if(error)throw error;
       setScreen('online');
     }
   }catch(error){setOnlineError(error.message||'Unable to authenticate.');}
   finally{setOnlineBusy(false);}
 };
 const leaveOnlineRoom=async()=>{
   if(!room?.id || !session?.user?.id)return;
   setOnlineError('');setOnlineBusy(true);
   try{
     const leavingRoomId=room.id;
     const {error}=await supabase.rpc('leave_game_room',{p_room_id:leavingRoomId});
     if(error)throw error;
     skipRoomRestoreRef.current=true;
     window.localStorage.setItem('star-cards-exited-room:'+session.user.id+':'+leavingRoomId,'1');
     setRoom(null);setRoomPlayers([]);setOnlineGame(null);setOnlineCards([]);setOnlineRoundResult(null);
     setOnlineStatus('waiting');setScreen('online');
   }catch(error){
     skipRoomRestoreRef.current=false;
     setOnlineError(error.message||'Could not leave the room. Please try again.');
   }finally{setOnlineBusy(false);}
 };
 const createOnlineRoom=async()=>{
   skipRoomRestoreRef.current=false;
   setOnlineError('');setRoomPlayers([]);setOnlineGame(null);setOnlineCards([]);setOnlineRoundResult(null);setOnlineBusy(true);
   try{
     const {data,error}=await supabase.rpc('create_game_room');
     if(error)throw error;
     const created=Array.isArray(data)?data[0]:data;
     setRoom({id:created.room_id,room_code:created.room_code,status:'waiting',host_id:session.user.id});
     setRoomCode(created.room_code);setScreen('lobby');
   }catch(error){setOnlineError(error.message||'Could not create room.');}
   finally{setOnlineBusy(false);}
 };
 const joinOnlineRoom=async(e)=>{
   e.preventDefault();
   skipRoomRestoreRef.current=false;setOnlineError('');setRoomPlayers([]);setOnlineGame(null);setOnlineCards([]);setOnlineRoundResult(null);setOnlineBusy(true);
   try{
     const {data,error}=await supabase.rpc('join_game_room',{p_room_code:roomCode.trim().toUpperCase()});
     if(error)throw error;
     const joined=Array.isArray(data)?data[0]:data;
     window.localStorage.removeItem('star-cards-exited-room:'+session.user.id+':'+joined.room_id);
     setRoom({id:joined.room_id,room_code:joined.room_code,status:'waiting'});
     setScreen('lobby');
   }catch(error){setOnlineError(error.message||'Could not join room.');}
   finally{setOnlineBusy(false);}
 };
 const startOnlineGame=async()=>{
   setOnlineError('');setOnlineBusy(true);
   try{
     const {error}=await supabase.rpc('start_game_room',{p_room_id:room.id});
     if(error)throw error;
     setOnlineStatus('playing');
     await loadOnlineGame();
   }catch(error){setOnlineError(error.message||'Could not start the game.');}
   finally{setOnlineBusy(false);}
 };
 const exitOnlineGame=async()=>{
   if(!onlineGame?.id || !session?.user?.id || !room?.id){
     setOnlineError('Could not identify the current game. Please try again.');
     return;
   }
   setOnlineBusy(true);
   setOnlineError('');
   try{
     const {error}=await supabase.rpc('exit_game_room',{p_game_id:onlineGame.id});
     if(error)throw error;
     skipRoomRestoreRef.current=true;
     window.localStorage.setItem('star-cards-exited-room:'+session.user.id+':'+room.id,'1');
     setRoom(null);setRoomPlayers([]);setOnlineGame(null);setOnlineCards([]);setOnlineRoundResult(null);
     setOnlineStatus('waiting');setScreen('home');
   }catch(error){
     setOnlineError(error.message||'Could not leave the game. Please try again.');
   }finally{
     setOnlineBusy(false);
   }
 };
   const loadMatchHistory=async()=>{
    if(!session?.user?.id)return;
    setHistoryBusy(true);setHistoryError('');setScreen('history');
    try{
      const playerId=session.user.id;
      const {data:memberships,error:membershipError}=await supabase.from('room_players').select('room_id').eq('player_id',playerId);
      if(membershipError)throw membershipError;
      const roomIds=[...new Set((memberships||[]).map(row=>row.room_id).filter(Boolean))];
      if(!roomIds.length){setMatchHistory([]);setMatchStats({matches:0,wins:0,losses:0,winRate:0});return;}
      const {data:gamesData,error:gamesError}=await supabase.from('games').select('id,room_id,status,winner_id,started_at,finished_at,game_rooms(room_code)').in('room_id',roomIds).eq('status','finished').order('finished_at',{ascending:false});
      if(gamesError)throw gamesError;
      const completed=gamesData||[];
      if(!completed.length){setMatchHistory([]);setMatchStats({matches:0,wins:0,losses:0,winRate:0});return;}
      let wins=0;
      const history=completed.map(game=>{
        const won=game.winner_id===playerId;if(won)wins++;
        const duration=game.finished_at&&game.started_at?Math.max(0,Math.round((new Date(game.finished_at)-new Date(game.started_at))/60000)):null;
        return {...game,won,duration,roomCode:game.game_rooms?.room_code||'ROOM'};
      });
      setMatchHistory(history);
      setMatchStats({matches:history.length,wins,losses:history.length-wins,winRate:history.length?Math.round(wins/history.length*100):0});
    }catch(error){setHistoryError(error.message||'Could not load your match history.');}
    finally{setHistoryBusy(false);}
  };
  const filtered=allCards.filter(c=>(filter==='All'||c.industry===filter)&&(`${c.name} ${c.industry}`.toLowerCase().includes(search.toLowerCase())));
 return <div className="app"><header><div className="brand-mark">✦</div><div><div className="brand">STAR CARDS</div><div className="tagline">THE INDIAN CINEMA TRUMP GAME</div></div><button className="icon-btn" onClick={()=>setSoundEnabled(v=>!v)} aria-label={soundEnabled?'Mute sounds':'Enable sounds'} title={soundEnabled?'Mute sounds':'Enable sounds'}>{soundEnabled?'🔊':'🔇'}</button><button className="icon-btn" onClick={()=>setShowRules(v=>!v)} aria-label="How to play"><Info/></button></header>
 {screen==='home'&&<main className="home-hub">
   <section className="home-hub-intro">
     <div className="eyebrow"><Sparkles size={15}/> THE STAR CARDS GAME HUB</div>
     <h1>Pick your game.<br/><em>Let the fun begin.</em></h1>
     <p className="intro">Choose a game to play. More challenges are on the way.</p>
   </section>
   <section className="game-selection-grid" aria-label="Choose a game">
     <article className="game-selection-card featured-game-card">
       <div className="game-card-art star-trump-art star-card-showcase" aria-label="Two sample Star Cards celebrity cards">
         <div className="showcase-card showcase-card-left"><img src="/portraits/shah_rukh_khan_3-spade.png" alt="Shah Rukh Khan Star Card"/><span>SHAH RUKH KHAN</span></div>
         <div className="showcase-card showcase-card-right"><img src="/portraits/rajinikanth_5-club.png" alt="Rajinikanth Star Card"/><span>RAJINIKANTH</span></div>
         <div className="showcase-sparkle" aria-hidden="true">✦</div>
       </div>
       <div className="game-card-copy"><div className="game-card-kicker">THE ORIGINAL GAME · 52 STARS</div><h2>Star Cards</h2><p>Choose a statistic, challenge your opponents and collect the deck.</p>
         <div className="game-card-actions"><button className="primary" onClick={()=>{setOnlineError('');setScreen(session?'online':'auth');}}><Users size={17}/> PLAY ONLINE</button><button className="secondary" onClick={startLocal}><Sparkles size={17}/> PLAY LOCALLY</button><button className="game-card-link" onClick={()=>setScreen('deck')}><Layers size={16}/> Browse the deck</button></div>
       </div>
     </article>
     <article className="game-selection-card coming-soon-card"><div className="game-card-art movie-quiz-art" aria-hidden="true"><span>🎬</span><b>GUESS<br/>THE MOVIE</b></div><div className="game-card-copy"><div className="game-card-kicker">CINEMA CHALLENGE</div><h2>Guess the Movie</h2><p>Identify films from posters, clues and iconic moments.</p><span className="coming-soon-label">COMING SOON</span></div></article>
     <article className="game-selection-card coming-soon-card"><div className="game-card-art memory-art" aria-hidden="true"><span>🃏</span><b>MEMORY<br/>MATCH</b></div><div className="game-card-copy"><div className="game-card-kicker">TEST YOUR MEMORY</div><h2>Celebrity Memory Match</h2><p>Find matching celebrity cards before the clock runs out.</p><span className="coming-soon-label">COMING SOON</span></div></article>
     <article className="game-selection-card coming-soon-card"><div className="game-card-art cinema-quiz-art" aria-hidden="true"><span>🏆</span><b>CINEMA<br/>QUIZ</b></div><div className="game-card-copy"><div className="game-card-kicker">HOW WELL DO YOU KNOW CINEMA?</div><h2>Cinema Quiz</h2><p>Challenge yourself with questions about Indian films and stars.</p><span className="coming-soon-label">COMING SOON</span></div></article>
     <article className="game-selection-card coming-soon-card"><div className="game-card-art who-art" aria-hidden="true"><span>❔</span><b>WHO<br/>AM I?</b></div><div className="game-card-copy"><div className="game-card-kicker">GUESS THE CELEBRITY</div><h2>Who Am I?</h2><p>Reveal clues and work out which star is hiding behind them.</p><span className="coming-soon-label">COMING SOON</span></div></article>
   </section>
   <section className="home-hub-footer">
     <div className="feature-row"><div><b>52</b><span>CHARACTERS</span></div><div><b>5</b><span>STAT CATEGORIES</span></div><div><b>8</b><span>ONLINE PLAYERS</span></div></div>
     <div className="home-utility-actions">{session&&<button className="secondary" onClick={loadMatchHistory}><Trophy size={17}/> MATCH HISTORY</button>}<button className="text-btn" onClick={()=>setShowRules(v=>!v)}>How to play <span>↗</span></button></div>
     <p className="disclaimer">Celebrity statistics are estimates for gameplay. Filmography totals and box-office figures can vary by source.</p>
   </section>
 </main>}
 {screen==='auth'&&<main className="content online-panel"><button className="back" onClick={()=>setScreen('home')}><ArrowLeft size={17}/> Back</button><div className="eyebrow">ONLINE MULTIPLAYER</div><h2>{authMode==='signup'?'Create your player account':authMode==='forgot'?'Reset your password':authMode==='update-password'?'Choose a new password':'Welcome back, player'}</h2><p>{authMode==='forgot'?'Enter your account email and we will send a secure reset link.':authMode==='update-password'?'Set a new password for your Star Cards account.':'Sign in to create a room or join a friend.'}</p>{!supabaseConfigured?<div className="online-alert">Online setup is not connected yet. Add the Supabase environment settings to your site before signing in.</div>:authMode==='forgot'?<form className="online-form" onSubmit={e=>{e.preventDefault();requestPasswordReset();}}><input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="Email address" autoComplete="email"/><button className="primary" disabled={onlineBusy}>{onlineBusy?'PLEASE WAIT':'SEND RESET LINK'}</button></form>:authMode==='update-password'?<form className="online-form" onSubmit={saveNewPassword}><input type="password" required minLength="6" value={password} onChange={e=>setPassword(e.target.value)} placeholder="New password" autoComplete="new-password"/><button className="primary" disabled={onlineBusy}>{onlineBusy?'PLEASE WAIT':'UPDATE PASSWORD'}</button></form>:<form className="online-form" onSubmit={signInOrRegister}>{authMode==='signup'&&<input value={username} onChange={e=>setUsername(e.target.value)} placeholder="Player name (optional)" maxLength="24"/>}<input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="Email address" autoComplete="email"/><input type="password" required minLength="6" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Password" autoComplete={authMode==='signup'?'new-password':'current-password'}/><button className="primary" disabled={onlineBusy}>{onlineBusy?'PLEASE WAIT':authMode==='signup'?'CREATE ACCOUNT':'SIGN IN'}</button></form>}{(authMode==='signin'||authMode==='signup')&&<button type="button" className="google-signin" disabled={onlineBusy} onClick={signInWithGoogle}><span className="google-mark">G</span>{onlineBusy?'CONNECTING...':'CONTINUE WITH GOOGLE'}</button>}{authMode==='signin'&&<><button className="secondary" disabled={onlineBusy} onClick={continueAsGuest}>{onlineBusy?'PLEASE WAIT':'CONTINUE AS GUEST · NO EMAIL'}</button><p className="disclaimer">Guest accounts are temporary and stay on this browser. Clearing browser data or switching devices can lose access to the guest account.</p><button className="text-btn" disabled={onlineBusy||!email.trim()} onClick={resendConfirmation}>RESEND VERIFICATION EMAIL</button><button className="text-btn" disabled={onlineBusy} onClick={()=>{setPassword('');setAuthMode('forgot');setOnlineError('');}}>FORGOT PASSWORD?</button></>}{authMode==='signup'&&<button className="text-btn" onClick={()=>{setAuthMode('signin');setOnlineError('');}}>Already registered? Sign in</button>}{(authMode==='forgot'||authMode==='update-password')&&<button className="text-btn" onClick={()=>{setPassword('');setAuthMode('signin');setOnlineError('');}}>Back to sign in</button>}{authMode==='signin'&&<button className="text-btn" onClick={()=>{setAuthMode('signup');setOnlineError('');}}>New to Star Cards? Create an account</button>}{onlineError&&<p className="online-alert">{onlineError}</p>}</main>}
 {screen==='online'&&<main className="content online-panel"><div className="online-heading"><button className="back" onClick={()=>setScreen('home')}><ArrowLeft size={17}/> Home</button><div className="eyebrow">ONLINE MULTIPLAYER</div></div><h2>Ready to play?</h2><p>Signed in as {session?.user?.is_anonymous?'Guest player':session?.user?.email||'Player'}</p><button className="primary" disabled={onlineBusy} onClick={createOnlineRoom}>CREATE A ROOM</button><form className="online-form join-form" onSubmit={joinOnlineRoom}><label>JOIN WITH ROOM CODE</label><input value={roomCode} onChange={e=>setRoomCode(e.target.value.toUpperCase())} placeholder="ENTER 6-CHARACTER CODE" maxLength="6" required/><button className="secondary" disabled={onlineBusy||roomCode.trim().length!==6}>JOIN ROOM</button></form>{!session?.user?.is_anonymous&&<button className="secondary" onClick={loadMatchHistory}><Trophy size={18}/> VIEW MATCH HISTORY</button>}<button className="text-btn" onClick={()=>supabase.auth.signOut()}>Sign out</button>{onlineError&&<p className="online-alert">{onlineError}</p>}</main>}
 {screen==='lobby'&&<main className="content online-panel"><button className="back" disabled={onlineBusy} onClick={leaveOnlineRoom}><ArrowLeft size={17}/> {onlineBusy?'LEAVING...':'Leave room'}</button><div className="eyebrow">PRIVATE GAME ROOM · 2–8 PLAYERS</div><h2>{onlineStatus==='playing'?'Game started':'Waiting for players'}</h2><div className="room-code-card"><span>SHARE THIS ROOM CODE</span><b>{room?.room_code}</b><button className="secondary" onClick={()=>navigator.clipboard?.writeText(room?.room_code||'')}>COPY CODE</button></div><div className="room-players">{[1,2,3,4,5,6,7,8].map(seat=>{const player=roomPlayers.find(p=>p.seat_number===seat);return <div key={seat}><Users/><span>PLAYER {seat}</span><b>{player?(player.player_id===session?.user?.id?'You':'Connected'):'Waiting...'}</b></div>;})}</div>{room?.host_id===session?.user?.id&&onlineStatus==='waiting'&&<button className="primary" disabled={onlineBusy||roomPlayers.length<2} onClick={startOnlineGame}>{onlineBusy?'STARTING...':`START MATCH · ${roomPlayers.length}/8`}</button>}{onlineStatus==='waiting'&&<p className="disclaimer">{roomPlayers.length>=2?`${roomPlayers.length} players connected. The host can start the match, or wait for more players.`:`Players connected: ${roomPlayers.length}/8. Invite up to seven friends.`}</p>}{onlineStatus==='playing'&&<p className="online-alert">Game started. Opening your private hand…</p>}{onlineError&&<p className="online-alert">{onlineError}</p>}</main>}
 {screen==='onlineGame'&&<main className="content online-panel online-game-panel">
   <div className="game-head"><button type="button" className="back" disabled={onlineBusy} onClick={exitOnlineGame}><ArrowLeft size={17}/> {onlineBusy?'LEAVING...':'Exit game'}</button><div className="round">ROUND <b>{onlineGame?.round_number||1}</b></div><span className="live-dot">LIVE</span></div>
   {onlineGame?.status==='finished'?<div className="winner-panel"><Trophy size={42}/><div className="eyebrow">MATCH COMPLETE</div><h2>{onlineGame.winner_id===session?.user?.id?'YOU WON!':'YOU LOST'}</h2><p>{onlineGame.winner_id===session?.user?.id?'Congratulations! You collected the full deck.':`Player ${roomPlayers.find(p=>p.player_id===onlineGame.winner_id)?.seat_number||''} won the match. Better luck next time!`}</p><button className="primary" onClick={()=>{setRoom(null);setRoomPlayers([]);setScreen('home');}}>HOME</button></div>:<>
     <div className="online-score"><div><span>YOUR CARDS</span><b>{onlineCards.length}</b></div><div><span>PLAYERS IN MATCH</span><b>{roomPlayers.length}/4</b></div></div>
     <div className="online-room-roster">{roomPlayers.map(player=><div className={player.player_id===onlineGame?.current_turn?'is-current':''} key={player.player_id}><span>PLAYER {player.seat_number}{player.player_id===session?.user?.id?' · YOU':''}</span><b>{player.player_id===onlineGame?.current_turn?'CHOOSING NEXT':'IN MATCH'}</b></div>)}</div><div className="turn-banner">{onlineGame?.current_turn===session?.user?.id?'Your turn — choose a statistic.':`Waiting for Player ${roomPlayers.find(p=>p.player_id===onlineGame?.current_turn)?.seat_number||''} to choose a statistic.`}</div>
     {onlineRoundResult&&<div className="round-reveal online-result"><div className="reveal-kicker">LAST ROUND · STAT SELECTED</div><h3>{getOnlineStat(onlineRoundResult.selected_stat)?.label||onlineRoundResult.stat_label||'Selected statistic'}</h3><div className="round-player-results">{(onlineRoundResult.round_results||[]).map(result=>{const isYou=result.player_id===session?.user?.id;const isWinner=result.player_id===onlineRoundResult.winner_id;return <div className={`round-player-result ${isWinner?'round-player-winner':''}`} key={result.player_id}><span>PLAYER {result.seat_number}{isYou?' · YOU':''}</span><strong>{result.card_name}</strong><b>{fmt(result.value)}{getOnlineStat(onlineRoundResult.selected_stat)?.suffix}</b></div>;})}</div><div className="reveal-winner">{onlineRoundResult.winner_id===session?.user?.id?'YOU WON THE ROUND!':`PLAYER ${roomPlayers.find(p=>p.player_id===onlineRoundResult.winner_id)?.seat_number||''} WON THE ROUND!`}</div></div>}
     {onlineCards.length>0?<div className="online-active-card"><label>YOUR ACTIVE CARD · {onlineCards.length} IN YOUR HAND · {onlineGame?.current_turn===session?.user?.id?'TAP A STAT TO PLAY':'WAITING FOR YOUR TURN'}</label><Card card={onlineCards[0]} selectable disabled={onlineGame?.current_turn!==session?.user?.id||onlineRoundBusy} onSelect={submitOnlineStat}/></div>:<p className="online-alert">You have been eliminated. Watch the remaining players battle for the deck.</p>}
     {onlineError&&<p className="online-alert">{onlineError}</p>}
   </>}
 </main>}
  {screen==='history'&&<main className="content online-panel history-panel"><button className="back" onClick={()=>setScreen('online')}><ArrowLeft size={17}/> Back</button><div className="eyebrow">PLAYER PROFILE</div><h2>Match history</h2><p>Your completed online matches and performance statistics.</p>{historyBusy?<div className="history-loading">Loading your match history...</div>:historyError?<p className="online-alert">{historyError}</p>:<>{matchStats&&<div className="history-stat-grid"><div><span>MATCHES</span><b>{matchStats.matches}</b></div><div><span>WINS</span><b>{matchStats.wins}</b></div><div><span>LOSSES</span><b>{matchStats.losses}</b></div><div><span>WIN RATE</span><b>{matchStats.winRate}%</b></div></div>}{matchHistory.length?<div className="match-history-list">{matchHistory.map(game=><article className="match-history-card" key={game.id}><div className="match-history-top"><div><span className="match-history-date">{new Date(game.finished_at||game.started_at).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'})}</span><strong>ROOM {game.roomCode}</strong></div><b className={game.won?'history-win':'history-loss'}>{game.won?'VICTORY':'DEFEAT'}</b></div><div className="match-history-metrics"><span><b>{game.duration===null?'—':game.duration+' min'}</b> duration</span></div></article>)}</div>:<div className="history-empty"><Trophy size={34}/><b>No completed matches yet</b><span>Your online match results will appear here after your first finished game.</span></div>}</>}<p className="disclaimer">Only completed online multiplayer matches are included. Local practice games are not saved to your account.</p><button className="secondary" onClick={loadMatchHistory} disabled={historyBusy}>REFRESH STATISTICS</button></main>}
  {screen==='deck'&&<main className="content"><button className="back" onClick={()=>setScreen('home')}><ArrowLeft size={17}/> Back</button><div className="section-head"><div><div className="eyebrow">THE COLLECTION</div><h2>Deck browser</h2><p>Explore all 52 Indian cinema stars.</p></div><span className="count">{filtered.length} CARDS</span></div><div className="search"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search celebrities or industries"/></div><div className="filters">{industries.map(x=><button key={x} className={filter===x?'active':''} onClick={()=>setFilter(x)}>{x}</button>)}</div><div className="deck-grid">{filtered.map(c=><div className="deck-item" key={c.id}><Card card={c} artworkOnly/></div>)}</div></main>}
 {screen==='game'&&<main className="content game"><div className="game-head"><button className="back" onClick={reset}><ArrowLeft size={17}/> Exit</button><div className="round">ROUND <b>{round}</b></div><button className="reset" onClick={localMode?startLocal:start}><RotateCcw size={16}/> Restart</button></div>
   {winner!==null?<div className="winner-panel"><Trophy size={44}/><div className="eyebrow">MATCH COMPLETE</div><h2>{localMode?(winner===0?'You win!':'Computer wins!'):`Player ${winner+1} wins!`}</h2><p>All cards have been collected.</p><button className="primary" onClick={localMode?startLocal:start}>PLAY AGAIN</button><button className="secondary" onClick={reset}>HOME</button></div>:<>
   <div className="scoreboard"><div className={turn===0?'current':''}><Users/><span>{localMode?'YOU':'PLAYER 1'}</span><b>{hands[0].length}</b><small>cards</small></div><div className="vs">VS</div><div className={turn===1?'current':''}><Users/><span>{localMode?'COMPUTER':'PLAYER 2'}</span><b>{hands[1].length}</b><small>cards</small></div></div>
   <div className="turn-banner">{message}</div>
   {chosen?<><div className="round-reveal"><div className="reveal-kicker">STAT SELECTED</div><h3>{stats.find(s=>s.key===chosen.key).label}</h3><div className="reveal-values"><div className={chosen.winner===0?'value-winner':''}><span>PLAYER 1</span><b>{fmt(chosen.a[chosen.key])}{stats.find(s=>s.key===chosen.key).suffix}</b></div><strong>VS</strong><div className={chosen.winner===1?'value-winner':''}><span>PLAYER 2</span><b>{fmt(chosen.b[chosen.key])}{stats.find(s=>s.key===chosen.key).suffix}</b></div></div><div className="reveal-winner">{chosen.tie?'ROUND TIED':`PLAYER ${chosen.winner+1} WINS THIS ROUND!`}</div></div><div className="battle"><div><label>{localMode?'YOU':'PLAYER 1'}</label><Card card={chosen.a} cleanArtwork winningCard={!chosen.tie&&chosen.winner===0}/></div><div className="versus">VS</div><div><label>{localMode?'COMPUTER':'PLAYER 2'}</label><Card card={chosen.b} cleanArtwork winningCard={!chosen.tie&&chosen.winner===1}/></div></div><div className="result-box"><button className="primary" onClick={nextRound}>NEXT ROUND</button></div></>:<><div className={`battle battle-selecting ${localMode?'local-selecting':''}`}><div className={`battle-player-card ${turn===0?'is-active':'is-waiting'}`}><label>{localMode?'YOUR CARD · YOUR TURN':`PLAYER 1 · ${turn===0?'YOUR TURN':'OPPONENT'}`}</label><Card card={hands[0][0]} selectable={turn===0} onSelect={play}/></div>{!localMode&&<><div className="versus">VS</div><div className={`battle-player-card ${turn===1?'is-active':'is-waiting'}`}><label>{`PLAYER 2 · ${turn===1?'YOUR TURN':'OPPONENT'}`}</label><Card card={hands[1][0]} selectable={turn===1} onSelect={play}/></div></>}</div></>}
   <div className="history"><b>RECENT ROUNDS</b>{history.length?history.slice(0,3).map((h,i)=><div key={i}><span>#{h.round} · {h.stat}</span><strong>{h.winner}</strong></div>):<p>Round results will appear here.</p>}</div>
   </>}
 </main>}
 {showRules&&<div className="modal-shade" onClick={()=>setShowRules(false)}><div className="modal" onClick={e=>e.stopPropagation()}><button className="close" onClick={()=>setShowRules(false)}>×</button><div className="eyebrow">QUICK RULES</div><h2>How to play</h2><ol><li>Two to four players join a private room. All 52 cards are dealt as evenly as possible.</li><li>The player whose turn it is chooses one of five statistics.</li><li>Every active player reveals their top card. Highest value wins; for Age, the lowest value wins.</li><li>The round winner collects every card played and chooses the next statistic.</li><li>If the best value is tied, the selecting player wins if tied; otherwise the earliest tied seat wins.</li><li>The last player with cards wins the match.</li></ol><p className="disclaimer">Each player sees only their own hand. Card comparisons and transfers are resolved securely on the server.</p></div></div>}
 <footer><span>STAR CARDS</span><span>BUILT FOR THE LOVE OF THE GAME ✦</span></footer></div>;
}
