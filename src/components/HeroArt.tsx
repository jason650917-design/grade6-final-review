import { useId } from 'react';
import { heroIds, heroes, type Hero, type Outfit } from '../utils/gear';

const shapes = {
  warrior:[136,370], ninja:[130,375], wizard:[173,390], rogue:[144,382],
};
const star='M0 -50 13 -14 48 -15 21 9 30 45 0 24 -30 45 -21 9 -48 -15 -13 -14Z';

export function HeroArt({hero,outfit:o,icon=false}:{hero:Hero;outfit:Outfit;icon?:boolean}) {
  const uid=useId().replace(/[^a-zA-Z0-9]/g,'');
  const paint=(key:string)=>'url(#'+uid+key+')';
  const [top,grip]=shapes[hero];
  const hairline={
    warrior:'M426 295L433 242 486 252 514 220 569 230 576 295',
    ninja:'M420 290L446 238 485 275 532 217 567 233 587 295',
    wizard:'M424 310L433 236 482 255 530 259 553 231 566 245 587 316',
    rogue:'M417 303L449 264 494 257 518 203 567 253 589 291',
  };
  const dye=o.hair==='violet'?['.81','.44','1.53']:o.hair==='frost'?['1.25','1.36','1.5']:['1.12','.58','.32'];
  const ice=o.hand==='crystal', moon=o.hand==='moon';
  const hue=ice?'#36eaff':moon?'#df91ff':'#ffc337';
  const tone=o.suit==='armor'?'#bd510e':o.suit==='mage'?'#6833be':'#047a60';
  const focus=o.hair?'314 45 372 326':o.head?'300 0 400 320':o.suit?'288 310 424 474':o.hand?'15 80 525 960':'0 0 1000 1100';
  return <svg viewBox={icon?focus:'0 0 1000 1100'} role="img" aria-label={heroes[hero].name+'造型'} className="block w-full h-full" preserveAspectRatio="xMidYMid meet">
    <defs>
      {Object.entries({gold:['#fffec2','#ffbc40','#a94c07'],gem:['#fff',hue,'#3240a4'],cloth:['#fff',tone,'#19133c'],wing:o.back==='dragon'?['#fff','#51deff','#354ade']:o.back==='cape'?['#ffcd70','#dc3144','#5c092b']:['#fff','#dde6ff','#7568ce']}).map(([id,c])=>
        <linearGradient id={uid+id} key={id} x2="0.7" y2="1">
          <stop stopColor={c[0]}/><stop offset=".48" stopColor={c[1]}/><stop offset="1" stopColor={c[2]}/>
        </linearGradient>)}
      <clipPath id={uid+'fringe'}><path d={'M310 45V329L399 324 '+hairline[hero].slice(1)+' L605 330H690V45Z'}/></clipPath>
      <filter id={uid+'dye'} colorInterpolationFilters="sRGB">
        <feColorMatrix type="saturate" values="0"/>
        <feComponentTransfer>
          <feFuncR type="linear" slope={dye[0]} intercept={o.hair==='frost'?'.26':'0'}/>
          <feFuncG type="linear" slope={dye[1]} intercept={o.hair==='frost'?'.26':'0'}/>
          <feFuncB type="linear" slope={dye[2]} intercept={o.hair==='frost'?'.26':'0'}/>
        </feComponentTransfer>
      </filter>
      <filter id={uid+'tint'} colorInterpolationFilters="sRGB">
        <feColorMatrix type="saturate" values=".15"/>
        <feComponentTransfer>
          {o.suit==='ranger'?<><feFuncR type="linear" slope=".48"/><feFuncG type="linear" slope="1.4"/><feFuncB type="linear" slope=".98"/></>:o.suit==='mage'?<><feFuncR type="linear" slope="1.08"/><feFuncG type="linear" slope=".67"/><feFuncB type="linear" slope="1.8"/></>:<><feFuncR type="linear" slope="1.55"/><feFuncG type="linear" slope="1.15"/><feFuncB type="linear" slope=".51"/></>}
        </feComponentTransfer>
      </filter>
      <clipPath id={uid+'coat'}><path d="M285 351H715V967H285Z"/></clipPath>
    </defs>
    {!icon && <g>
      <ellipse cx="500" cy="996" rx="335" ry="70" fill="#0b1034" stroke={heroes[hero].color} strokeWidth="8"/>
      <ellipse cx="500" cy="992" rx="288" ry="55" stroke="#ffdc90" strokeWidth="5" fill={heroes[hero].color} fillOpacity=".18"/>
      <ellipse cx="500" cy="992" rx="197" ry="36" fill="#070923" fillOpacity=".65"/>
    </g>}
    {o.back && [0,1].map(i=><g key={i} transform={i?'translate(1000) scale(-1 1)':''} fill={paint('wing')} stroke={o.back==='dragon'?'#c1ffff':'#ffe5a4'} strokeWidth="6" strokeLinejoin="round">
      {o.back==='cape'?<>
        <path d="M490 384 Q344 292 302 487T90 866Q300 856 493 948Z"/>
        <path d="M426 426 Q305 783 141 838Q336 732 356 518" fill="#890c31" stroke="none"/>
        <path d="M135 844Q310 839 497 929" strokeWidth="14" fill="none"/>
        <path d={star} transform="translate(244 790) scale(.7)" fill={paint('gold')}/>
      </>:o.back==='dragon'?<>
        <path d="M489 638 322 342 108 168 170 281 31 425 134 399 41 687Q176 548 232 745Q305 555 402 725Z"/>
        <path d="M476 596 281 330 66 437 180 278 90 152 322 310Z"/>
        <path d="M280 333 43 686 170 394ZM280 333 228 735 320 550Z" fill="#92e5ff"/>
        <path d="M174 282 272 335 157 378Z" fill="white"/>
      </>:<>
        <path d="M478 591Q354 272 55 147Q21 276 113 345L58 317Q39 442 161 493L100 490Q140 605 233 609L196 639Q357 742 480 659Z"/>
        {[0,1,2,3].map(j=><path key={j} transform={'rotate('+(-j*13)+' 419 594)'} d="M418 592Q255 405 104 246Q115 452 418 650" stroke="#b1bdfb"/>)}
        <path d={star} transform="translate(299 504)" fill={paint('gold')}/>
      </>}
    </g>)}
    {(!icon || o.suit || o.hair) && <g>
      {['base',...(o.suit?['coat']:[]),...(o.hair?['fringe']:[])].map(layer=><g key={layer} clipPath={layer==='base'?undefined:paint(layer)} filter={layer==='base'?undefined:paint(layer==='coat'?'tint':'dye')}>
        <svg x="308" y="36" width="384" height="1024" viewBox={heroIds.indexOf(hero)*384+' 0 384 1024'} overflow="hidden">
          <image href="./adventurers.png" width="1536" height="1024"/>
        </svg>
      </g>)}
    </g>}
    {o.suit && <g stroke="#ffe7a3" strokeWidth="5" fill={paint('cloth')} strokeLinejoin="round">
      {o.suit==='armor'?<>
        <path d="M415 381L500 413 585 381 565 478 500 507 435 478Z"/>
        {[0,1].map(i=><path key={i} transform={i?'translate(1000) scale(-1 1)':''} d="M432 370 387 345 323 400 369 399 346 450 422 419Z" fill={paint('gold')}/>)}
        <path d={star} transform="translate(500 445) scale(.75)" fill={paint('gold')}/>
      </>:o.suit==='ranger'?<>
        <path d="M371 367 Q506 419 629 364 L580 432 503 472 394 418Z"/>
        <path d="M502 445Q453 378 538 384Q545 433 502 445Z" fill="#bffc6f"/>
      </>:<>
        <path d="M430 350Q500 409 570 350L645 454 572 433 500 482 428 433 355 454Z"/>
        <path d="M500 390 530 422 500 465 470 422Z" fill="#c4f9ff"/>
      </>}
    </g>}
    {o.head && <g transform={'translate(500 '+top+')'} strokeLinejoin="round" strokeWidth="5">
      {o.head==='crown'?<g transform="rotate(-7)" stroke="#fff4a9">
        <path d="M-87 18 -114 -65 -53 -29 0 -97 53 -29 114 -65 87 18 Q0 2 -87 18Z" fill={paint('gold')}/>
        <path d="M0 -63 23 -29 0 0 -23 -29Z" fill="#18c5fe"/>
        {[-1,0,1].map(i=><circle key={i} cx={i*114} cy={i?-65:-97} r="9" fill="#fff19e"/>)}
      </g>:o.head==='ears'?[0,1].map(i=><g key={i} transform={i?'scale(-1 1)':''}>
        <path d="M-127 67Q-157 -49 -128 -78Q-65 -63 -27 -7Z" fill="#252248" stroke="#f5ce77"/>
        <path d="M-114 31 -121 -50 -65 -9Z" fill="#ff93ba"/>
      </g>):<g transform="translate(68 19) rotate(19)" stroke="#215447" fill="#94e657">
        <path d="M0 0 Q-7 -112 -89 -65Q-72 -19 0 -32Q48 -25 71 -97Q-7 -101 0 -32Z"/>
        <path d={star} transform="scale(.52)" fill={paint('gold')}/>
      </g>}
    </g>}
    {o.hand && (hero==='rogue'?[0,1]:[0]).map(i=><g key={i} transform={(i?'translate(1000) scale(-1 1) ':'')+'translate('+grip+' 628)'} stroke="#fff2bb" strokeWidth="5" strokeLinejoin="round">
      {hero==='ninja'?<g transform="translate(-81 4) rotate(12)">
        {[0,90,180,270].map(a=><path key={a} transform={'rotate('+a+')'} d="M-33 -7 -62 -95 5 -55 36 2Z" fill={paint('gem')}/>)}
        <circle r="33" fill={paint('gold')}/><circle r="15" fill="#252452"/>
      </g>:hero==='wizard'?<g transform="rotate(-16)">
        <path d="M-9 323V-322H9V323Z" fill={paint('gold')}/>
        {moon?<path d="M20 -450A96 96 0 1 0 89 -300A83 83 0 0 1 20 -450" fill={paint('gold')}/>:<path d="M-81 -369Q0 -254 81 -369Q63 -224 0 -260Q-63 -224 -81 -369" fill={paint('gold')}/>}
        <path d={ice?'M0 -474 60 -377 0 -302 -60 -377Z':star} transform={ice?'':'translate(0 -365) scale(1.25)'} fill={paint('gem')}/>
      </g>:<g transform={hero==='warrior'?'rotate(35)':'rotate(32) scale(.74)'}>
        <path d="M-12 -48H12V95H-12Z" fill="#573853"/>
        <path d="M-50 85 -42 354 0 422 42 354 50 85Z" fill={paint('gem')}/>
        <path d="M0 107V419L-42 353 -45 117Z" fill="#ffffff" opacity=".57"/>
        <path d="M-93 128 -81 60 0 83 81 60 93 128 0 105Z" fill={paint('gold')}/>
        <path d="M0 54 32 91 0 132 -32 91Z" fill={hue}/>
      </g>}
    </g>)}
  </svg>;
}
