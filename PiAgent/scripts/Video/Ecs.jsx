import React from "react";
import {AbsoluteFill,Composition,Html5Audio,Sequence,staticFile,useCurrentFrame,registerRoot} from "remotion";

const mint="#6BF1CC", gold="#FFB761", white="#F4F7FF", ink="#0B1429", dim="#ABBDD9", line="#354968";
const clamp=x=>Math.min(1,Math.max(0,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t)};
const mix=(a,b,t)=>a+(b-a)*smooth(t);
const sans='"Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
const mono='Consolas, monospace';
const title=(x,y,t,size=42,color=white,w=700,anchor="start",font=sans)=>
  <text x={x} y={y} fontFamily={font} fill={color} fontWeight={w} textAnchor={anchor} fontSize={size}>{t}</text>;
const tag=(x,y,t,color=mint,size=23)=>title(x,y,t,size,color,700,"start",mono);

function Rover({x,y,s=1,travel=0,frame}){
 return <g transform={`translate(${x} ${y}) scale(${s})`}>
  <ellipse cx="5" cy="-1" rx="159" ry="12" fill="#080E23" opacity=".7"/>
  <g transform={`translate(0 ${Math.sin(travel/8)*1.8})`} stroke="#111D36" strokeWidth="5" strokeLinejoin="round">
   <path d="M-90 -78 V-124 H-50 V-87 M44 -84 V-162 H62 V-80" fill="#8DABC6"/>
   <path d="M-111 -106 L-136 -175" stroke="#DBE8FF" strokeWidth="4"/>
   <circle cx="-136" cy="-175" r="6" fill={gold} stroke="none" opacity={.75+.23*Math.sin(frame*.18)}/>
   <path d="M-124 -113 L-94 -144 L-57 -113 Z" fill="#E6EDF9"/>
   <path d="M-147 -161 Q-139 -97 -70 -145Z" fill="#C3D3E6"/>
   <path d="M-154 -161 L-68 -144" stroke={white} strokeWidth="7"/>
   <path d="M-111 -153 L-109 -178" stroke="#91A7C1"/>
   <rect x="17" y="-193" width="88" height="48" rx="12" fill="#DCE9F7"/>
   <rect x="41" y="-185" width="64" height="33" rx="10" fill="#142741"/>
   <circle cx="85" cy="-169" r="10" fill={mint} stroke="#28506A"/>
   <circle cx="57" cy="-169" r="6" fill="#55AFB9" stroke="none"/>
   <path d="M-125 -99 H89 L139 -69 L124 -35 H-119 L-139 -72Z" fill="#BCCCE0"/>
   <path d="M-125 -99 H89 L139 -69 H-139Z" fill="#F5F8FD"/>
   <path d="M-127 -68 H131 L123 -48 H-120Z" fill="#D57132" stroke="none"/>
   <rect x="-45" y="-116" width="71" height="48" rx="7" fill="#FBA048"/>
   <path d="M-80 -91 H-55 M-80 -82 H-55" stroke="#6B819E"/>
   <rect x="106" y="-76" width="26" height="12" rx="4" fill="#FFF9BF" stroke="none"/>
   <path d="M-104 -26 L-37 -59 L0 -22 L54 -59 L106 -26" stroke="#718AA7" strokeWidth="11" fill="none"/>
  </g>
  {title(-9,-80,"07",29,ink,700,"middle",mono)}
  {[-103,0,103].map(px=><g key={px} transform={`translate(${px} -32) rotate(${travel*1.79})`}>
   <circle r="35" fill="#0A1121" stroke="#506383" strokeWidth="3"/>
   <circle r="29" stroke="#354660" strokeWidth="7" fill="none" strokeDasharray="6 6"/>
   <circle r="17" fill="#8599B5" stroke="#CBD7E5" strokeWidth="3"/>
   <circle r="7" fill="#172138"/><circle cy="-12" r="3" fill={white}/>
  </g>)}
 </g>
}
function Rock({x,y,s=1,travel=0}){
 return <g transform={`translate(${x} ${y}) scale(${s})`}>
  <ellipse cy="0" rx="91" ry="10" fill="#080E23" opacity=".65"/>
  <g transform={`translate(0 -51) rotate(${travel})`}>
   <path d="M-78 18 L-50 -35 L-4 -60 L54 -34 L79 14 L52 51 H-52Z" fill="#72809C" stroke={ink} strokeWidth="4"/>
   <path d="M-78 18 L-50 -35 L-4 -60 L16 -14 L-23 13Z" fill="#DBD7D0"/>
   <path d="M-4 -60 L54 -34 L16 -14Z" fill="#B6C0D4"/>
   <path d="M-23 13 L16 -14 L54 -34 L34 15 L52 51 L-13 51Z" fill="#8796B0"/>
   <path d="M34 15 L54 -34 L79 14 L52 51Z" fill="#526080"/>
   <path d="M-78 18 L-23 13 L-13 51 H-52Z" fill="#99A8BF"/>
  </g>
 </g>
}

function Sky({frame}){
 return <>
  <defs>
   <linearGradient id="sky" x2="1" y2="1"><stop stopColor="#0D172E"/><stop offset=".57" stopColor="#172E4D"/><stop offset="1" stopColor="#25536A"/></linearGradient>
   <linearGradient id="planet" x2=".8" y2="1"><stop stopColor="#8CF5D8"/><stop offset=".6" stopColor="#34769D"/><stop offset="1" stopColor="#193756"/></linearGradient>
   <clipPath id="orb"><circle r="112"/></clipPath>
   <linearGradient id="land" x2="0" y2="1"><stop stopColor="#7589A8"/><stop offset="1" stopColor="#273B5B"/></linearGradient>
  </defs>
  <rect width="1600" height="900" fill="url(#sky)"/>
  {Array.from({length:125},(_,i)=><circle key={i} cx={(i*477.331)%1600} cy={(i*167.149)%560} r={i%9===0?2:1} fill="#E3F7FF" opacity={.36+.27*Math.sin(frame/20+i)}/>)}
  <g transform={`translate(1328 ${224+5*Math.sin(frame/90)}) rotate(-22)`}>
    <circle r="121" fill="#78D2FF" opacity=".09"/><circle r="112" fill="url(#planet)"/>
    <g clipPath="url(#orb)" fill="#C4FBE6" opacity=".36">
     <path d="M-128 -72 Q-55 -32 8 -51 T131 -57 L131 -32 Q50 -42 0 -25 T-125 -46Z"/>
     <path d="M-126 8 Q-41 32 41 5 T110 -1 L110 19 Q-30 48 -121 23Z"/>
     <ellipse cx="40" cy="53" rx="62" ry="7"/>
    </g>
    <path d="M-111 -15 C-229 3 -226 46 12 33 S210 -17 111 -15" stroke="#98D9EF" strokeWidth="6" fill="none" opacity=".8"/>
  </g>
  <path d="M0 546 L152 439 L266 504 L478 413 L584 477 L806 372 L966 466 L1139 357 L1276 451 L1443 384 L1600 453 V711 H0Z" fill="#3A5574"/>
  <path d="M806 372 L738 482 L966 466Z M1139 357 L1096 445 L1276 451Z M1443 384 L1379 457 L1600 453Z" fill="#2B405F"/>
  <path d="M0 541 Q329 454 694 517 Q999 550 1600 468 V730 H0Z" fill="#506686"/>
  <path d="M0 535 Q479 583 905 528 Q1324 488 1600 533 V733 H0Z" fill="url(#land)"/>
  {Array.from({length:44},(_,i)=><ellipse key={i} cx={(i*277.32)%1600} cy={556+(i*53.52)%155} rx={4+i%6*4} ry={1+i%4} fill="#122642" opacity=".45"/>)}
 </>;
}

function Host({female}){
 return <g transform="translate(114 802)">
  <circle r="52" fill={female?gold:mint}/>
  <path d={female?"M-36 17 Q-46 -39 0 -41 Q41 -40 35 24 L-36 27Z":"M-29 -8 Q-40 -41 -6 -42 L24 -39 Q37 -33 27 -4Z"} fill="#1C2439"/>
  <path d="M-41 31 Q-24 13 0 15 Q27 14 41 31 Q1 72 -41 31" fill="#223454"/>
  <rect x="-10" y="5" width="20" height="26" fill="#E9A778"/>
  <rect x="-24" y="-33" width="48" height="53" rx="22" fill="#FDD1A2"/>
  <path d="M-28 -9 Q-5 -14 3 -28 Q9 -17 27 -12 Q30 -39 0 -40 Q-28 -39 -28 -9" fill="#1C2439"/>
  {[-10,10].map(x=><circle key={x} cx={x} cy="-5" r="2.8" fill={ink}/>)}
  {!female&&<path d="M-21 -11 H-4 V0 H-21Z M4 -11 H21 V0 H4Z M-4 -7 H4" stroke={ink} strokeWidth="2.4" fill="none"/>}
  <path d="M-6 7 Q0 12 6 7" fill="none" stroke="#AD5141" strokeWidth="2.5"/>
  <path d="M-12 20 L0 30 L12 20 L7 42 H-7Z" fill={white}/>
 </g>
}

const chapters=["月球实验","实体","组件","系统","更新位置","组合变化","要点回顾"];
function Panel({x,y,w,h,stroke=line,fill="#14253F",children}){
 return <g transform={`translate(${x} ${y})`}><rect width={w} height={h} rx="23" fill={fill} stroke={stroke} strokeWidth="2"/>{children}</g>;
}
function Scene({frame,scene,index,p,t}){
 const hero=scene===0;
 if(hero)return <>
   <Sky frame={frame}/>
   <g transform={`translate(${mix(-35,0,t*1.8)} 0)`}>
    {tag(86,172,"GAME ARCHITECTURE   /   01",mint,26)}
    {title(76,338,"ECS",181,white,700,"start",mono)}
    {title(81,435,"为什么石头也能跑？",65)}
   </g>
   <Rover x={mix(870,1010,t/6)} y={613} s={1.57} travel={mix(0,89,t/6)} frame={frame}/>
   <Rock x={1370} y={613} s={1.32}/>
   {index>=1 && title(1370,416,"?",80,gold,700,"middle",mono)}
   {title(86,673,"实体  /  组件  /  系统",31,white)}
 </>;
 if(scene===4||scene===5){
   const second=scene===5;
   const u=second?(index===13?clamp((p-.04)*1.45):0):(index===10?clamp((p-.29)*1.68):1);
   const car=(second?13:10)+3*u,rock=18+(second?u:0);
   const axis=x=>188+(x-10)*132;
   return <>
    <Sky frame={frame}/>
    <rect width="1600" height="346" fill={ink} opacity=".92"/>
    {tag(83,142,second?"COMPONENT ADDED":"MOVEMENT SYSTEM",mint,24)}
    {title(80,217,second?"岩石也有速度了":"位置怎么更新？",58)}
    {title(83,293,second?"同一套规则，两个实体":"新位置 = 原位置 + 速度 × 时间",36,dim)}
    <Panel x={838} y={122} w={676} h={175} stroke={second?gold:mint}>
     {title(36,58,second?"岩石  #12   ·   速度 +1 米/秒":"月球车  #07   ·   速度 +3 米/秒",30,second?gold:mint)}
     {title(36,131,second?"18 m  →  19 m":"10 m  →  13 m",54,white,700,"start",mono)}
     {title(630,130,u.toFixed(2)+" s",30,dim,700,"end",mono)}
    </Panel>
    <path d="M85 603 H1530" stroke={white} strokeWidth="3"/>
    {Array.from({length:11},(_,i)=><g key={i}>
      <path d={`M${axis(i+10)} 603 v18`} stroke={white} strokeWidth="3"/>
      {title(axis(i+10),661,(i+10)+"",28,white,700,"middle",mono)}
    </g>)}
    {title(98,661,"米",23,white)}
    <Rover x={axis(car)} y={574} s={.88} travel={(car-10)*150} frame={frame}/>
    <Rock x={axis(rock)} y={574} s={.93} travel={0}/>
    {[[car,mint,second?13:10],[rock,gold,18]].map(([v,c,a],i)=><g key={i}>
      <path d={`M${axis(a)} 603 H${axis(v)}`} stroke={c} strokeWidth="9"/>
      <circle cx={axis(v)} cy="603" r="10" fill={c} stroke={ink} strokeWidth="3"/>
    </g>)}
    {second&&title(axis(rock),422,"+ 速度",33,gold,700,"middle")}
   </>;
 }
 const summary=scene===6;
 if(summary) return <>
  {title(82,186,"三个问题，读懂 ECS",66)}
  {["Entity","Component","System"].map((en,i)=>{
   const x=82+i*486, c=[mint,gold,"#A9BBFF"][i];
   return <Panel key={en} x={x} y={mix(267,238,(t-i*.13)*2)} w={462} h={390} stroke={c}>
    {tag(32,59,en,c,30)}
    {title(32,130,["实体","组件","系统"][i],53)}
    {i===0?<Rover x={230} y={297} s={.74} frame={frame}/>:i===1?<g>
       {tag(50,211,"Position   16 m",mint,38)}
       {tag(50,273,"Velocity   +3 m/s",gold,36)}
      </g>:<g>
       <path d="M65 227 H383 M366 209 L386 227 L366 245" stroke={c} strokeWidth="6" fill="none"/>
       {[88,211,330].map((x,j)=><circle key={x} cx={x} cy="227" r="22" fill={j===Math.floor(t*1.2)%3?c:ink} stroke={c} strokeWidth="4"/>)}
      </g>}
    {title(32,355,["是谁？","有哪些数据？","按什么规则更新？"][i],33,white)}
   </Panel>
  })}
 </>;
 const en=["","Entity","Component","System"];
 const data=scene>=2, filter=scene===3;
 return <>
  {tag(83,154,"ECS   /   0"+scene+"   "+en[scene].toUpperCase(),mint,25)}
  {title(80,236,[null,"实体是一个编号","组件保存数据","系统筛选并更新"][scene],62)}
  {title(83,302,[null,"同一个世界，不同的 ID","用两个组件描述一维运动","移动需要位置和速度同时存在"][scene],33,dim)}
  <g transform="translate(1250 205)">
    {["E","C","S"].map((ch,j)=><g key={ch} transform={`translate(${j*96} 0)`}>
     <rect x="-40" y="-54" width="80" height="91" rx="14" fill={j+1===scene?mint:"#273957"}/>
     {title(0,13,ch,59,j+1===scene?ink:dim,700,"middle",mono)}
    </g>)}
  </g>
  {[0,1].map(i=>{
    const x=82+i*735, c=i?gold:mint;
    const highlight=filter&&index===9;
    return <Panel key={i} x={x} y={mix(382,354,(t-i*.09)*2.5)} w={699} h={311} stroke={highlight?(i?line:mint):scene===2&&index===6+i?c:line}>
      {title(32,63,i?"岩石":"月球车",36)}
      {title(660,63,i?"#12":"#07",39,c,700,"end",mono)}
      {i?<Rock x={data?159:355} y={239} s={1.13}/>:<Rover x={data?156:350} y={246} s={.82} frame={frame}/>}
      {data&&<g>
        {[0,1].map(j=><g key={j} transform={`translate(306 ${91+j*75})`}>
         <rect width="356" height="61" rx="10" fill={j&&i?"#1D304A":"#243C59"} stroke={j&&i?dim:"none"} strokeDasharray="6 6"/>
         {title(20,41,j?"速度":"位置",26,j&&i?dim:white)}
         {title(334,41,scene===2 && index<6+i ? "?" : j?(i?"缺少":"+3 m/s"):(i?"18 m":"10 m"),30,j&&i?dim:c,700,"end",j&&i?sans:mono)}
        </g>)}
      </g>}
      {filter&&title(483,279,highlight?(i?"跳过":"✓  更新位置"):"参与更新？",27,highlight&&!i?mint:dim,700,"middle")}
      {!data&&title(350,284,i?"实体 12":"实体 07",24,c,700,"middle")}
    </Panel>
  })}
 </>;
}

function Episode({clips,durationInFrames}){
 const frame=useCurrentFrame();
 const index=Math.max(0,clips.findLastIndex(c=>frame>=c.start-3));
 const clip=clips[index],female=clip.speaker==="女",c=female?gold:mint;
 const first=clips.find(v=>v.scene===clip.scene);
 const local=frame-clip.start;
 const t=Math.max(0,frame-first.start+3)/24;
 const p=clamp(local/clip.duration);
 return <AbsoluteFill style={{backgroundColor:ink}}>
  {clips.map(v=><Sequence key={v.name+v.start} from={v.start} durationInFrames={v.duration}>
    <Html5Audio src={staticFile(v.name)}/>
  </Sequence>)}
  <svg viewBox="0 0 1600 900" width="100%" height="100%" style={{fontFamily:sans}}>
    <defs>
      <pattern id="grid" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M0 48 V0 H48" stroke="#1D2E49" strokeWidth="2" fill="none"/></pattern>
    </defs>
    <rect width="1600" height="900" fill="url(#grid)"/>
    <Scene frame={frame} scene={clip.scene} index={index} p={p} t={t}/>
    <rect width="1600" height="87" fill={ink}/>
    <path d="M82 29 h17 v15 H82Z M105 29h17v15h-17Z M82 50h17v13H82Z M105 50h17v13h-17Z" fill={mint}/>
    {title(141,57,"游戏开发实验室",29)}
    {tag(405,56,"E C S    /    01",dim,23)}
    {title(1380,56,chapters[clip.scene],25,white,600,"end")}
    {tag(1410,57,"0"+(clip.scene+1)+" / 07",mint,26)}
    <rect y="710" width="1600" height="190" fill="#070F20"/>
    <path d="M0 710 H1600" stroke={line} strokeWidth="2"/>
    <Host female={female}/>
    {title(192,792,female?"林晓":"陈默",34,c)}
    {Array.from({length:14},(_,i)=>{
      const h=local>0&&p<1?5+23*Math.abs(Math.sin(frame*.31+i*.53)*Math.cos(i*.31)):4;
      return <rect key={i} x={193+i*6} y={826-h/2} width="3.6" height={h} rx="2" fill={c}/>;
    })}
    <path d="M309 762 V842" stroke={line} strokeWidth="2"/>
    {title(350,815,clip.text,Math.min(38,Math.floor(1160/clip.text.length)),white,500)}
    <rect y="893" width="1600" height="7" fill={line}/>
    <rect y="893" width={1600*(frame+1)/durationInFrames} height="7" fill={mint}/>
  </svg>
 </AbsoluteFill>
}
registerRoot(()=> <Composition id="ECS" component={Episode} width={1920} height={1080} fps={24}
 durationInFrames={240} calculateMetadata={({props})=>({durationInFrames:props.durationInFrames})}/>);
