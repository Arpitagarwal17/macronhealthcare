// Flowing contours echo the curved edge of the turntable.
export function Wave(){
  return <svg className="mc-wave" aria-hidden="true" viewBox="0 0 1600 800" fill="none" preserveAspectRatio="none">
    {Array.from({length:27},(_,i)=><path key={i}
      d={`M-150 ${458+i*10} C 202 ${945-i*4}, 648 ${595+i*5}, 876 ${470+i*3} S 1284 ${470-i*8}, 1780 ${-130+i*19}`}
      stroke="currentColor" strokeWidth={i%6===0?1.45:.85} opacity={.43+i*.021}/>)}
  </svg>
}

export function Turntable(){
  return <div className="mc-table" aria-hidden="true">
    <svg viewBox="0 0 820 236" fill="none" preserveAspectRatio="none">
      <defs>
        <linearGradient id="mc-face" x1="0" x2="1" y1="0" y2="0">
          <stop stopColor="#438ed3"/><stop offset=".035" stopColor="#b1deff"/>
          <stop offset=".09" stopColor="#65b1fa"/><stop offset=".24" stopColor="#276bc4"/>
          <stop offset=".48" stopColor="#123f98"/><stop offset=".69" stopColor="#2c7cd9"/>
          <stop offset=".9" stopColor="#99dafa"/><stop offset=".956" stopColor="#f7fdff"/>
          <stop offset="1" stopColor="#71b8ed"/>
        </linearGradient>
        <linearGradient id="mc-rim" x2="0" y2="1">
          <stop stopColor="#76c9ff"/><stop offset=".6" stopColor="#d2efff"/>
          <stop offset=".92" stopColor="#99d4ff"/><stop offset="1" stopColor="#f1ffff"/>
        </linearGradient>
        <linearGradient id="mc-foot"><stop stopColor="#437ac5"/><stop offset=".19" stopColor="#234ca3"/><stop offset=".39" stopColor="#072970"/><stop offset=".72" stopColor="#1c62c9"/><stop offset=".94" stopColor="#8ac7ff"/><stop offset="1" stopColor="#4285cb"/></linearGradient>
        <radialGradient id="mc-top" cx=".61" cy=".28" r=".72">
          <stop stopColor="#f9feff"/><stop offset=".5" stopColor="#d6f1ff"/><stop offset="1" stopColor="#76bbfb"/>
        </radialGradient>
        <radialGradient id="mc-fade" cx=".5" cy=".45" r=".5">
          <stop stopColor="#001038" stopOpacity=".96"/><stop offset=".76" stopColor="#002363" stopOpacity=".62"/><stop offset="1" stopColor="#002163" stopOpacity="0"/>
        </radialGradient>
        <linearGradient id="mc-reflex"><stop stopColor="white" stopOpacity="0"/><stop offset=".11" stopColor="#c0faff"/><stop offset=".37" stopColor="white" stopOpacity=".03"/><stop offset=".71" stopColor="#c7fcff"/><stop offset=".97" stopColor="white" stopOpacity="0"/></linearGradient>
      </defs>
      <ellipse cx="407" cy="145" rx="410" ry="94" fill="url(#mc-fade)"/>
      <path d="M53 113h714v22c0 39-160 71-357 71S53 174 53 135z" fill="url(#mc-foot)"/>
      <path d="M53 127c0 39 160 71 357 71s357-32 357-71" stroke="#a2edff" strokeWidth="2.2"/>
      <path d="M33 84h754v40c0 42-169 76-377 76S33 166 33 124z" fill="url(#mc-face)"/>
      <path d="M33 120c0 42 169 76 377 76s377-34 377-76" stroke="url(#mc-reflex)" strokeWidth="1.8"/>
      <path d="M33 93c0 44 169 78 377 78s377-34 377-78" stroke="url(#mc-reflex)" strokeWidth="6" opacity=".59"/>
      <ellipse cx="410" cy="86" rx="377" ry="78" fill="url(#mc-rim)" stroke="white" strokeOpacity=".82" strokeWidth="2"/>
      <ellipse cx="410" cy="83" rx="374" ry="75" fill="url(#mc-top)" stroke="#fff" strokeOpacity=".62" strokeWidth="1.8"/>
      <ellipse cx="410" cy="83" rx="351" ry="67" stroke="url(#mc-reflex)" strokeWidth="2.5"/>
    </svg>
    <i/>
  </div>
}