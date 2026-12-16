"use strict";
const tabs=[...document.querySelectorAll(".game-tab")];
const panels={xo:document.getElementById("xo-panel"),memory:document.getElementById("memory-panel"),snake:document.getElementById("snake-panel"),"2048":document.getElementById("2048-panel")};
let activeGame="xo";
tabs.forEach(tab=>tab.addEventListener("click",()=>{
 activeGame=tab.dataset.game;
 Object.entries(panels).forEach(([key,panel])=>panel.hidden=key!==activeGame);
 tabs.forEach(item=>{const active=item===tab;item.classList.toggle("active",active);item.setAttribute("aria-pressed",String(active));});
}));

// XO
const cells=[...document.querySelectorAll(".xo-cell")],xoStatus=document.getElementById("xo-status");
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

// Memory
const symbols=["🍎","🚀","🌟","🐱","⚽","🎈"];let first=null,lock=false,moves=0,matches=0,deck=[];
const memoryBoard=document.getElementById("memory-board"),memoryStatus=document.getElementById("memory-status");
function shuffle(items){for(let i=items.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[items[i],items[j]]=[items[j],items[i]];}return items;}
function updateMemory(){memoryStatus.textContent="الأزواج: "+matches+" من 6 — المحاولات: "+moves+(matches===6?" — أحسنت! أكملت اللعبة.":"");}
function resetMemory(){first=null;lock=false;moves=0;matches=0;deck=shuffle([...symbols,...symbols]);memoryBoard.replaceChildren();deck.forEach((symbol,index)=>{const button=document.createElement("button");button.type="button";button.className="memory-card";button.textContent="؟";button.dataset.symbol=symbol;button.setAttribute("aria-label","بطاقة مخفية "+(index+1));button.addEventListener("click",()=>flip(button));memoryBoard.append(button);});updateMemory();}
function flip(card){if(lock||card.disabled||card===first)return;card.textContent=card.dataset.symbol;card.classList.add("revealed");card.setAttribute("aria-label","بطاقة "+card.dataset.symbol);if(!first){first=card;return;}moves++;if(first.dataset.symbol===card.dataset.symbol){first.disabled=true;card.disabled=true;matches++;first=null;updateMemory();return;}lock=true;const previous=first;first=null;updateMemory();window.setTimeout(()=>{[previous,card].forEach(item=>{item.textContent="؟";item.classList.remove("revealed");item.setAttribute("aria-label","بطاقة مخفية");});lock=false;},750);}
document.getElementById("memory-reset").addEventListener("click",resetMemory);
resetMemory();

// Snake — touch controls and keyboard arrows
const snakeBoard=document.getElementById("snake-board"),snakeStatus=document.getElementById("snake-status"),snakeStart=document.getElementById("snake-start");
const snakeSize=12;let snake=[],food={x:6,y:6},snakeDirection="up",nextDirection="up",snakeTimer=null,snakeScore=0,snakeRunning=false;
function paintSnake(){snakeBoard.replaceChildren();for(let y=0;y<snakeSize;y++)for(let x=0;x<snakeSize;x++){const cell=document.createElement("span");cell.className="snake-cell";if(snake.some(part=>part.x===x&&part.y===y))cell.classList.add("snake-part");if(food.x===x&&food.y===y)cell.classList.add("snake-food");snakeBoard.append(cell);}}
function placeFood(){const free=[];for(let y=0;y<snakeSize;y++)for(let x=0;x<snakeSize;x++)if(!snake.some(part=>part.x===x&&part.y===y))free.push({x,y});if(!free.length)return false;food=free[Math.floor(Math.random()*free.length)];return true;}
function stopSnake(message){snakeRunning=false;if(snakeTimer)window.clearInterval(snakeTimer);snakeTimer=null;snakeStatus.textContent=message+" — النقاط: "+snakeScore;snakeStart.textContent="العب مرة أخرى";}
function tickSnake(){snakeDirection=nextDirection;const vector={up:{x:0,y:-1},down:{x:0,y:1},left:{x:-1,y:0},right:{x:1,y:0}}[snakeDirection];const head={x:snake[0].x+vector.x,y:snake[0].y+vector.y};const eating=head.x===food.x&&head.y===food.y;const body=eating?snake:snake.slice(0,-1);if(head.x<0||head.y<0||head.x>=snakeSize||head.y>=snakeSize||body.some(part=>part.x===head.x&&part.y===head.y)){stopSnake("انتهت اللعبة!");return;}snake.unshift(head);if(eating){snakeScore+=10;if(!placeFood()){stopSnake("فزت!");return;}}else snake.pop();snakeStatus.textContent="النقاط: "+snakeScore;paintSnake();}
function setSnakeDirection(direction){if(!snakeRunning)return;const opposite={up:"down",down:"up",left:"right",right:"left"};if(direction!==opposite[nextDirection])nextDirection=direction;}
function resetSnake(){if(snakeTimer)window.clearInterval(snakeTimer);snake=[{x:6,y:7},{x:6,y:8},{x:6,y:9}];snakeDirection="up";nextDirection="up";snakeScore=0;placeFood();snakeRunning=true;snakeStatus.textContent="النقاط: 0";snakeStart.textContent="إعادة بدء اللعبة";paintSnake();snakeTimer=window.setInterval(tickSnake,220);}
snakeStart.addEventListener("click",resetSnake);
document.querySelectorAll("[data-direction]").forEach(button=>button.addEventListener("click",()=>setSnakeDirection(button.dataset.direction)));

// 2048 — keyboard and on-screen controls
const numberBoard=document.getElementById("number-board"),numberStatus=document.getElementById("2048-status");
let tiles=Array(16).fill(0),numberScore=0,numberWon=false,numberOver=false;
function spawnTile(){const empty=tiles.map((v,i)=>v===0?i:-1).filter(i=>i>=0);if(!empty.length)return;const index=empty[Math.floor(Math.random()*empty.length)];tiles[index]=Math.random()<0.9?2:4;}
function paint2048(){numberBoard.replaceChildren();tiles.forEach((value,index)=>{const cell=document.createElement("span");cell.className="number-cell"+(value?" tile-"+Math.min(value,2048):"");cell.textContent=value||"";cell.setAttribute("role","gridcell");cell.setAttribute("aria-label",value?String(value):"فارغ");numberBoard.append(cell);});numberStatus.textContent="النقاط: "+numberScore+(numberWon?" — وصلت إلى 2048! أحسنت.":numberOver?" — لا توجد حركات أخرى.":"");}
function canMove2048(){for(let i=0;i<16;i++){if(!tiles[i])return true;const row=Math.floor(i/4),col=i%4;if(col<3&&tiles[i]===tiles[i+1])return true;if(row<3&&tiles[i]===tiles[i+4])return true;}return false;}
function move2048(direction){if(numberOver)return;const before=tiles.join(","),next=tiles.slice();for(let line=0;line<4;line++){let indexes=[];for(let pos=0;pos<4;pos++){if(direction==="left")indexes.push(line*4+pos);if(direction==="right")indexes.push(line*4+(3-pos));if(direction==="up")indexes.push(pos*4+line);if(direction==="down")indexes.push((3-pos)*4+line);}let values=indexes.map(i=>next[i]).filter(Boolean);for(let i=0;i<values.length-1;i++){if(values[i]===values[i+1]){values[i]*=2;numberScore+=values[i];values.splice(i+1,1);if(values[i]===2048)numberWon=true;}}while(values.length<4)values.push(0);indexes.forEach((index,i)=>next[index]=values[i]);}tiles=next;if(tiles.join(",")!==before){spawnTile();numberOver=!canMove2048();paint2048();}}
function reset2048(){tiles=Array(16).fill(0);numberScore=0;numberWon=false;numberOver=false;spawnTile();spawnTile();paint2048();}
document.querySelectorAll("[data-move]").forEach(button=>button.addEventListener("click",()=>move2048(button.dataset.move)));
document.getElementById("number-reset").addEventListener("click",reset2048);
window.addEventListener("keydown",event=>{const keys={ArrowUp:"up",ArrowDown:"down",ArrowLeft:"left",ArrowRight:"right"};const direction=keys[event.key];if(!direction)return;if(activeGame==="2048"){event.preventDefault();move2048(direction);}else if(activeGame==="snake"){event.preventDefault();setSnakeDirection(direction);}});
reset2048();
