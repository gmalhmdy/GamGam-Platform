"use strict";
const tabs=[...document.querySelectorAll(".game-tab")];
const xoPanel=document.getElementById("xo-panel"), memoryPanel=document.getElementById("memory-panel");
tabs.forEach(tab=>tab.addEventListener("click",()=>{
 const memory=tab.dataset.game==="memory";
 xoPanel.hidden=memory; memoryPanel.hidden=!memory;
 tabs.forEach(item=>{const active=item===tab;item.classList.toggle("active",active);item.setAttribute("aria-pressed",String(active));});
}));
const cells=[...document.querySelectorAll(".xo-cell")], xoStatus=document.getElementById("xo-status");
const wins=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
let board=Array(9).fill(""),turn="X",finished=false;
function resetXO(){board=Array(9).fill("");turn="X";finished=false;xoStatus.textContent="الدور على X";cells.forEach((cell,i)=>{cell.textContent="";cell.disabled=false;cell.setAttribute("aria-label","المربع "+(i+1));});}
cells.forEach((cell,i)=>cell.addEventListener("click",()=>{
 if(finished||board[i])return;board[i]=turn;cell.textContent=turn;cell.disabled=true;cell.setAttribute("aria-label","المربع "+(i+1)+" "+turn);
 const line=wins.find(combo=>combo.every(index=>board[index]===turn));
 if(line){finished=true;xoStatus.textContent="فاز اللاعب "+turn+"!";cells.forEach(item=>item.disabled=true);return;}
 if(board.every(Boolean)){finished=true;xoStatus.textContent="تعادل!";return;}
 turn=turn==="X"?"O":"X";xoStatus.textContent="الدور على "+turn;
}));
document.getElementById("xo-reset").addEventListener("click",resetXO);
const symbols=["🍎","🚀","🌟","🐱","⚽","🎈"];let first=null,lock=false,moves=0,matches=0,deck=[];
const memoryBoard=document.getElementById("memory-board"),memoryStatus=document.getElementById("memory-status");
function shuffle(items){for(let i=items.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[items[i],items[j]]=[items[j],items[i]];}return items;}
function updateMemory(){memoryStatus.textContent="الأزواج: "+matches+" من 6 — المحاولات: "+moves+(matches===6?" — أحسنت! أكملت اللعبة.":"");}
function resetMemory(){first=null;lock=false;moves=0;matches=0;deck=shuffle([...symbols,...symbols]);memoryBoard.replaceChildren();deck.forEach((symbol,index)=>{const button=document.createElement("button");button.type="button";button.className="memory-card";button.textContent="؟";button.dataset.symbol=symbol;button.setAttribute("aria-label","بطاقة مخفية "+(index+1));button.addEventListener("click",()=>flip(button));memoryBoard.append(button);});updateMemory();}
function flip(card){if(lock||card.disabled||card===first)return;card.textContent=card.dataset.symbol;card.classList.add("revealed");card.setAttribute("aria-label","بطاقة "+card.dataset.symbol);if(!first){first=card;return;}moves++;if(first.dataset.symbol===card.dataset.symbol){first.disabled=true;card.disabled=true;matches++;first=null;updateMemory();return;}lock=true;const previous=first;first=null;updateMemory();window.setTimeout(()=>{[previous,card].forEach(item=>{item.textContent="؟";item.classList.remove("revealed");item.setAttribute("aria-label","بطاقة مخفية");});lock=false;},750);}
document.getElementById("memory-reset").addEventListener("click",resetMemory);
resetMemory();