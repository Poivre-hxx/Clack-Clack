'use strict';

// Time is expressed in recorded frames. A complete handover takes 196.
const fps=25, names=['边牧','德牧','西高地','兔子'];
const ease=x=>x*x*(3-2*x);
const lerp=(a,b,f)=>a+(b-a)*ease(f);
const recording=[], chapters=[];
const state={title:'启动与摆放',caption:'双击 Di-Di.exe，打开桌宠',x:1272,y:1020,
  px:1150,py:695,visible:true,icon:true,menu:null,click:0};
function chapter(title) {
  state.title=title;
  chapters.push({frame:recording.length,title});
}
function take(n,action) {
  for(let i=0;i<n;i++) {
    const input=action?.((i+1)/n,i);
    recording.push({...state,input});
    state.click=0;
  }
}
function point(x,y,n=13) {
  const {px,py}=state;
  state.visible=true;
  take(n,t=>{state.px=lerp(px,x,t);state.py=lerp(py,y,t);});
}
function select(parent,index,x=1080,y=485) {
  point(x,y,13);
  state.click=1;
  const top=parent===-1 ? index : parent;
  const row=[13,35,57,79,101,115,129][top];
  state.menu={x,y,top,child:-1};
  point(x+145,y+2*row,11);
  if (parent!==-1) {
    point(x+260,y+2*row,7);
    state.menu={x,y,top,child:index};
    point(x+286,y+2*row,3);
    point(x+378,y+2*row+44*index,10);
  }
  take(6);
  state.click=1;
  take(3);
  state.menu=null;
  state.visible=false;
  take(1,()=>`click ${parent} ${index}`);
}
function keys(n) {
  // Include a short 80 ms burst so the real-time handoff between taps is visible.
  const taps=new Set([0,7,13,18,29,34,43,45,47,49,51,53,61,71,78,88,95]);
  let letter=0;
  take(n,(_,i)=>taps.has(i)?'key '+(letter++%2?'I':'D'):null);
}
function mouse(n) {
  state.visible=true;
  // Map the demo pointer to the same normalized coordinates as Activity.
  const path=[[1590,335],[1380,221],[432,268],[280,660],[451,865],[1514,787],[1658,484]];
  take(n,t=>{
    const step=t*(path.length-1),i=Math.min(Math.floor(step),path.length-2);
    const [x,y]=path[i],[xx,yy]=path[i+1];
    state.px=lerp(x,xx,step-i);state.py=lerp(y,yy,step-i);
    const down=Math.abs(step-3)<.03||Math.abs(step-5)<.03;
    state.click=down?1:0;
    return `move ${Math.round((state.px/960-1)*1000)} ${Math.round((state.py/540-1)*1000)} ${down?1:0}`;
  });
}

chapter('启动与摆放');
take(13);
point(972,487,20);
state.click=1;take(5);state.click=1;take(7);
state.icon=false;state.visible=false;
state.caption='启动后，兔子会出现在屏幕右下角';
take(75);
state.caption='按住鼠标左键，拖动到喜欢的位置';
point(1280,743,15);
state.click=1;
take(35,t=>{
  state.x=lerp(1272,960,t);
  state.y=lerp(1020,816,t);
  state.px=state.x+8;state.py=state.y-277;
});
take(11);
state.caption='右键打开菜单，选择「显示大小」';
select(3,3,1010,548);
// The camera follows the resized desktop window, keeping the keyboard in view.
state.y=1030;
state.caption='放大到 800 px，看看待机时的呼吸和眨眼';
take(100);

chapter('键盘同步');
state.caption='默认显示按键字母，可在右键菜单中关闭';
take(34);
state.caption='左右爪交替轻拍，手边浮出刚按下的字母';
keys(100);take(16);
chapter('隔空控鼠');
state.caption='移动指针，桌宠旁的小鼠标跟着移动';
mouse(130);
state.caption='鼠标停下约 80 毫秒，前爪放下，恢复待机';
take(81);

for (const id of names.keys()) {
  const name=names[id];
  chapter(id===0?'兔子退场 · 边牧上场':id===3?'兔子回到键盘前':name+'上场');
  state.caption=id===0?'右键选择「切换角色」，让边牧接班':'切换角色  /  '+name;
  select(0,id);
  state.caption=id===0?'兔子欠身让座，临走前再回头看一眼':
    id===3?'兔子背手走来，抬爪请西高地让座':'';
  // First tick is on the click. Leave every entry and exit at normal speed.
  take(195);
  state.caption='';
  take(15);
  state.caption=name+'  ·  安静待机';take(47);
  state.caption=name+'  ·  敲键盘';keys(72);take(14);
  state.caption=name+'  ·  隔空控鼠';mouse(83);
  state.caption=name+'  ·  停下鼠标，恢复待机';take(41);
}

chapter('隐藏字母与暂停');
state.caption='取消勾选「显示按键字母」';
select(-1,2);
state.caption='关掉字母后，前爪依旧跟着敲键';
keys(60);
state.caption='移一下鼠标，让前爪悬空画圈';
mouse(66);take(35);
state.caption='选择「暂停同步」，暂时定住画面';
select(-1,1);
take(70);
state.caption='再选「继续同步」，从刚才的位置接着播';
select(-1,1);take(26);keys(31);
chapter('归位与退出');
state.caption='把桌宠缩小到 352 px';
select(3,0);
state.caption='选择「回到右下角」，也可以双击托盘图标';
select(-1,4,994,682);
state.x=1460;state.y=1020;
take(47);
state.caption='右键选择「退出 Di Di」，关闭桌宠';
select(-1,6,1490,651);
state.end=true;state.caption='';take(28);
module.exports={recording,chapters,fps};
