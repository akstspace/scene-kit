// Skeletons and what people wear on them. Made by tools/bundle.sh; do not edit.
import*as b from"/three/build/three.module.js";const m=(e,t,n)=>Math.min(n,Math.max(t,e)),e={r:.352,front:-.57,back:.56,crank:[.29,.13,.17],pedalX:.148,grip:[.298,1.077,-.09],saddle:[1.02,.42],riddenSeat:[.89,.37]},{abs:S,atan2:i,cos:a,max:o,min:s,sin:c,sqrt:l}=Math,u=(e,t,n=0)=>l(e*e+t*t+n*n),d=(e,t,n)=>{let r=s(1,o(0,(n-e)/(t-e)));return r*r*(3-2*r)};var f=class{n;data;from;to;width;constructor(e,t=96){this.n=t,this.width=e[0].length-1,this.from=e[0][0],this.to=e[e.length-1][0],this.data=new Float32Array((t+1)*this.width);for(let n=0;n<=t;n++){let r=this.from+(this.to-this.from)*n/t,i=0;for(;i<e.length-2&&r>e[i+1][0];)i++;let a=e[i],o=e[i+1],s=o[0]-a[0],c=(r-a[0])/s;for(let t=1;t<=this.width;t++){let r=(o[t]-a[t])/s,l=n=>{let i=e[n-1],a=e[n],o=e[n+1];if(!i||!o)return r;let s=(a[t]-i[t])/(a[0]-i[0]),c=(o[t]-a[t])/(o[0]-a[0]);return s*c<=0?0:2*s*c/(s+c)},u=l(i),d=l(i+1),f=c*c,p=f*c;this.data[n*this.width+t-1]=(2*p-3*f+1)*a[t]+(p-2*f+c)*s*u+(3*f-2*p)*o[t]+(p-f)*s*d}}}at(e,t){let n=s(1,o(0,(e-this.from)/(this.to-this.from)))*this.n,r=s(this.n-1,n|0),i=n-r,a=this.width;return this.data[r*a+t]*(1-i)+this.data[(r+1)*a+t]*i}soft(e,t){let n=s(1,o(0,(e-this.from)/(this.to-this.from)))*this.n,r=s(this.n-1,n|0),i=n-r,a=this.width,c=this.data,l=c[r*a+t],u=c[(r+1)*a+t],d=r?c[(r-1)*a+t]:2*l-u,f=r<this.n-1?c[(r+2)*a+t]:2*u-l;return l+.5*i*(u-d+i*(2*d-5*l+4*u-f+i*(3*(l-u)+f-d)))}},p=class{bumps;map;rows;constructor(e,t=[],n=e=>e){this.bumps=t,this.map=n,this.rows=new f(e,48)}radius(e,t){t=this.map(t);let n=a(e),r=c(e),i=this.rows,o=i.soft(t,n>0?0:1),s=i.soft(t,r>0?2:3),l=1/u(n/o,r/s);for(let n of this.bumps){let r=(t-n.t)/n.st;if(S(r)>2.6)continue;let i=e*57.29578-n.a;i-=360*Math.round(i/360);let a=i/n.sa;S(a)<2.6&&(l+=n.amp*Math.exp(-r*r-a*a))}return l}cx(e){return this.rows.soft(this.map(e),4)}cy(e){return this.rows.soft(this.map(e),5)}dist(e,t,n,r=0){e-=this.cx(n),t-=this.cy(n);let a=i(t,e),s=this.radius(a,n),c=u(e,t)-s-r;if(S(c)>9)return c*.95;let d=(this.radius(a+.05,n)-s)/(.05*o(s,1)),f=(this.radius(a,n+2)-s)/2;return c/l(1+d*d+f*f)}};b.Skeleton;const t=(e,t,n,r,i)=>({t:e,a:t,amp:n,st:r,sa:i}),h=[[-330,50,50,50,50,0,0],[-270,49,49,50,50,0,0],[-200,45,43,49,49,0,0],[-140,42,41,49,47,0,0],[-80,38,38,43,43,0,0],[-35,38,40,37,38,0,1],[0,40,42,34,35,0,3],[35,44,43,38,36,0,2],[70,44,43,40,38,0,1],[110,39,38,39,37,0,0],[155,31.5,31,35,34,0,0],[200,25,24.5,31,30.5,0,0],[232,22.2,21.8,29.3,29.6,0,0],[255,21.6,21,30.2,30,0,0],[275,19,19,29,28,0,0]],g=[t(-150,88,5,52,34),t(-175,-72,4.5,60,30),t(-190,-118,4,55,26),t(-150,10,-2,60,14),t(-150,172,-2,60,14),t(4,-90,6.5,17,20),t(-6,178,3.5,15,16),t(-4,0,2.5,15,16),t(-22,-90,-3,14,22),t(48,32,5,42,24),t(70,172,3.5,48,26),t(95,-48,2.5,60,16),t(24,95,-3,20,26),t(222,178,.75,38,10),t(225,158,.65,36,9),t(215,40,.65,42,12),t(243,-38,2.8,13,23),t(248,74,1.3,12,21)];((e,t)=>new p(h,g,n=>n<0?n*290/e:t-n<60?255-(t-n):n*195/195))(290,255);const _=e=>(e-640)/5.2,v=e=>(e-985)/5.2,{abs:y,exp:n,max:ee,min:te,sqrt:x}=Math,r=(e,t)=>t.map(([t,n,r,i,a])=>[t,n,r/2/5.2,i*e,a*e]),C=[{joints:[[522,562],[487,332],[479,200]],tip:[482,79],cap:8.4,low:-1.5,roll:0,nail:[484,116,61,70],rows:r(1,[[528,600,112,11,11.5],[508,470,107,9.6,11],[496,401,104,8.6,10.6],[485,332,108,9.6,9.4],[480,265,97,7.9,9.4],[479,200,94,7.5,7.8],[481,140,88,6.2,8.2],[482,122,86,5.7,7.8]])},{joints:[[642,578],[627,308],[624,150]],tip:[628,18],cap:8.4,low:0,roll:0,nail:[629,56,62,76],rows:r(1.02,[[643,610,112,11.4,11.5],[631,460,104,9.6,11],[628,380,103,8.6,10.6],[626,308,106,9.7,9.4],[624,230,96,7.9,9.4],[624,150,92,7.5,7.8],[627,85,89,6.2,8.2],[628,62,86,5.7,7.8]])},{joints:[[742,602],[754,368],[768,215]],tip:[778,87],cap:8,low:-1.2,roll:0,nail:[777,126,55,72],rows:r(.95,[[738,640,108,11.2,11.5],[742,475,98,9.6,11],[748,429,94,8.7,10.6],[753,368,97,9.7,9.4],[761,290,85,7.8,9.4],[768,215,83,7.5,7.8],[773,150,82,6.2,8.2],[775,130,79,5.7,7.8]])},{joints:[[836,648],[872,462],[895,347]],tip:[908,230],cap:7,low:-3.8,roll:.06,nail:[909,263,46,62],rows:r(.85,[[826,690,104,11,12],[853,530,91,9.7,11.4],[861,504,88,9,10.6],[871,462,86,9.7,9.4],[883,404,80,7.8,9.4],[894,346,78,7.4,7.8],[901,290,77,6.2,8.2],[904,270,73,5.7,7.8]])}],w={joints:[[478,895],[352,706],[289,584]],tip:[211,446],cap:9.4,low:-9,roll:.42,nail:[226,492,60,74],rows:r(1,[[480,900,118,11,13],[415,800,116,10.5,14],[352,706,108,10,11.5],[331,652,103,9,10.4],[296,580,106,9.4,9.6],[258,508,98,7.6,9.8],[240,482,93,6.6,9.4]])};var T=class{f;ox;oz;dx;dz;len;t;constructor(e){this.f=e;let[t,n]=[e.rows[0],e.rows[e.rows.length-1]];this.ox=_(t[0]),this.oz=v(t[1]);let r=_(n[0])-this.ox,i=v(n[1])-this.oz;this.len=u(r,i),this.dx=r/this.len,this.dz=i/this.len,this.t=new f(e.rows.map(([e,t,n,r,i])=>{let[a,o]=this.on(_(e),v(t));return[a,o,n,r,i]}),48)}on(e,t){return e-=this.ox,t-=this.oz,[e*this.dx+t*this.dz,-e*this.dz+t*this.dx]}dist(e,t,n){e-=this.ox,n-=this.oz;let r=e*this.dx+n*this.dz,i=n*this.dx-e*this.dz,a=this.t,o=ee(y(i)-18,-r-16,r-this.len-14);if(o>9)return o;let s=this.f===w,c=d(this.len-24,this.len,r),l=a.at(r,1)*(s?1.14:1+.058*d(4,33,r)),f=i-a.at(r,0),p=t-this.f.low,m=this.f.roll;if(m){let e=f+p*m;p=(p-f*m)/x(1+m*m),f=e/x(1+m*m)}let h=p>0?1.08:1.15+.045*c,g=a.at(r,p>0?2:3)*(h+(s?.07:0)),_=r>this.len?(r-this.len)/this.f.cap:r<0?r/12:0,v=f/l,b=p/g,S=x(v*v+b*b+_*_);return S<.001?-te(l,g):S*(S-1)/u(v/l,b/g,_/this.f.cap)}half(e){return this.t.at(e,1)}mid(e){return this.t.at(e,0)}};C.map(e=>new T(e)),new T(w),new f([[570,452,884,11.5,12.5],[620,450,883,12.5,13],[700,452,871,13.2,14],[780,456,860,14,14.5],[860,462,839,15,15],[940,474,803,16.5,16],[1010,490,795,18,17]].map(([e,t,n,r,i])=>[v(e),_(t),_(n),r,i]),64),[[[528,585],[628,900]],[[644,600],[650,905]],[[741,620],[682,900]],[[832,665],[706,900]]].map(([e,t])=>[_(e[0]),v(e[1]),_(t[0]),v(t[1])]),_(405),v(720),_(462),v(640);const E=([e,t],n)=>new b.Vector3(_(e),n,v(t)),ne=[w,...C].map(e=>e.joints.map((t,n)=>E(t,e.low+(n?-.5:0)))),re=[w,...C].map(e=>E(e.tip,e.low));new b.Matrix4,new b.Matrix4,new b.Quaternion,new b.Quaternion,new b.Euler,new b.Vector3(0,1,0),[w,...C].map((e,t)=>{let n=re[t].clone().sub(ne[t][0]).setY(0).normalize();return new b.Vector3(-n.z,e.roll?e.roll*.8:0,n.x).normalize()});const D=(e,t,n,r=0)=>({bend:[e,t,n],spread:r}),ie={hang:{thumb:{over:.205,down:.15,roll:.23,bend:[.135,.12]},fingers:[D(.07,.18,.09,.019),D(.105,.235,.12,.005),D(.16,.29,.145,-.025),D(.205,.325,.18,-.067)]},half:{thumb:{over:.2,down:.42,roll:.5,bend:[.45,.36]},fingers:[D(.6,.95,.45,.02),D(.72,1.05,.5),D(.8,1.1,.52,-.03),D(.84,1.08,.52,-.08)]},phone:{thumb:{over:.05,down:.75,roll:.55,bend:[.35,.3]},fingers:[D(.3,.75,.5,.02),D(.36,.85,.55),D(.4,.95,.6,-.04),D(.45,1,.6,-.1)]},grip:{thumb:{over:.55,down:.46,roll:.82,bend:[.6,.7]},fingers:[D(1.2,1.45,.75,.02),D(1.25,1.5,.8),D(1.28,1.52,.8,-.04),D(1.3,1.5,.8,-.08)]},flat:{thumb:{over:.065,down:-.012,roll:.085,bend:[.068,.048]},fingers:[D(.122,.16,.075,.029),D(.135,.166,.085),D(.153,.178,.09,-.035),D(.166,.196,.1,-.08)]},open:{thumb:{over:-.052,down:.13,roll:.36,bend:[.11,.073]},fingers:[D(.047,.095,.055,-.075),D(.06,.085,.06),D(.093,.14,.08,.04),D(.145,.195,.11,.125)]},cup:{thumb:{over:.12,down:.85,roll:.5,bend:[.45,.35]},fingers:[D(.6,.9,.5,.03),D(.68,.95,.52),D(.74,1,.54,-.05),D(.78,1,.54,-.11)]}};Object.keys(ie).length;const O=[`pelvis`,`chest`,`head`,`upperR`,`foreR`,`handR`,`thighR`,`shankR`,`footR`,`toeR`,`hemR`,`upperL`,`foreL`,`handL`,`thighL`,`shankL`,`footL`,`toeL`,`hemL`,`phone`,`gripR`,`gripL`,`backR`,`backL`,`ponytail`],k=e=>O.indexOf(e),A=(e,t,n)=>Array.from({length:n},(r,i)=>e+(t-e)*(i+1)/n),ae=(e,t,n)=>Array.from({length:e},(e,r)=>r>=t&&r<n?[r,r+.5]:[r]).flat(),oe=ae(65,20,44),se=ae(58,19,49),j=(e,t,n,r,i,a,o,s,c,l=!1)=>({id:e,rows:t.length,cols:n+1,vs:t,pic:r,chart:i,flip:e.endsWith(`L`)&&e!==`stole`,lying:l,bones:[0,1,2,3].map(e=>k(a[e]??a[0])),at:0,kind:o,mid:s,far:c}),M=e=>Array.from({length:e},(t,n)=>n/(e-1)),ce=[0,.004,.008,...A(.008,.3,16),...A(.3,.585,14),.59,.595,...A(.595,.975,12),.988,1],N=[0,...A(0,.47,21),.48,.49,...A(.49,.975,21),.985,.993,1],le=[1,4,7,10,14,18,22,27,32,34,38,42,46,48],ue=[2,8,18,32,48],P=[0,4,8,13,18,22,24,29,34,40,45,47],F=[0,7,22,45],de=[640,0,224,448],I=[864,0,160,320],L=[864,320,160,176],R=[0,544,80,96];[j(`head`,se.map(e=>e/57),oe.length-1,`head`,[0,0,640,544],[`chest`,`head`],1,[20,4],[7,8]),j(`torso`,ce,64,`cloth`,[0,0,640,640],[`pelvis`,`chest`,`hemR`,`hemL`],0,[le,4],[ue,4]),j(`legR`,N,40,`cloth`,de,[`pelvis`,`thighR`,`shankR`,`footR`],0,[P,4],[F,4]),j(`legL`,N,40,`cloth`,de,[`pelvis`,`thighL`,`shankL`,`footL`],0,[P,4],[F,4]),j(`armR`,N,32,`cloth`,I,[`chest`,`upperR`,`foreR`,`handR`],0,[P,4],[F,8]),j(`armL`,N,32,`cloth`,I,[`chest`,`upperL`,`foreL`,`handL`],0,[P,4],[F,8]),j(`shoeR`,M(32),24,`cloth`,L,[`shankR`,`footR`,`toeR`],3,[7,3],[3,6]),j(`shoeL`,M(32),24,`cloth`,L,[`shankL`,`footL`,`toeL`],3,[7,3],[3,6]),j(`earR`,M(13),36,`head`,R,[`head`],1,[5,6],[0,0]),j(`earL`,M(13),36,`head`,R,[`head`],1,[5,6],[0,0]),j(`knot`,M(25),32,`head`,[88,544,552,96],[`chest`,`head`,`ponytail`],1,[7,4],[4,8],!0),j(`pack`,M(17),16,`cloth`,[640,448,224,192],[`chest`,`head`],0,[7,2],[4,4]),j(`phone`,M(4),4,null,[0,0,1,1],[`phone`],4,[4,1],[0,0]),j(`mask`,M(9),12,null,[0,0,1,1],[`chest`,`head`],6,[5,2],[3,4]),j(`stole`,M(65),16,null,[0,0,1,1],[`pelvis`,`chest`],7,[15,4],[7,8]),j(`wrap`,M(21),48,null,[0,0,1,1],[`chest`,`head`],8,[9,4],[4,8]),j(`hair`,M(3900),1,`head`,[0,0,640,544],[`head`],5,[0,0],[0,0])].reduce((e,t)=>(t.at=e,e+t.rows*t.cols),0),k(`pelvis`),k(`chest`),k(`hemR`),k(`hemL`),k(`pelvis`),k(`chest`),k(`backR`),k(`backL`),k(`pelvis`),k(`chest`),k(`hemR`),k(`backR`),k(`pelvis`),k(`chest`),k(`hemL`),k(`backL`);const z=(e,t,n)=>{let r=((e,t,n)=>Math.min(n,Math.max(t,e)))((e-t)/(n-t),0,1);return r*r*(3-2*r)},B=(e,t,n)=>e+(t-e)*n,et=(e,t=0)=>{let n=Math.sin(e*127.1+t*311.7)*43758.5453;return n-Math.floor(n)};function V(e,t,n){let r=0,i=e.length-1;if(t>=e[0][0])return e[0][n];if(t<=e[i][0])return e[i][n];for(;i-r>1;){let n=r+i>>1;e[n][0]>=t?r=n:i=n}return B(e[r][n],e[i][n],(e[r][0]-t)/(e[r][0]-e[i][0]))}const tt=(e,t,n=0)=>{let r=e/(t-1)*2-1;return Math.PI*(r*(1-n)+r*r*r*n)};function H(e,t){let[n,r,i,a,o,s]=e.hands[t],c=t?-1:1,l=(e=>Math.min(e[6],e[5]*.235)/.0425)(e.hands[t]),u=s/.18,d=-o*c,f=a*c;return Float64Array.of(0,d*l,-a*u,n,0,f*l,-o*u,r,l,0,0,i)}{let e=[];for(let t=1;e.length<780;t++){let n=t*.7548776662%1,r=t*.5698402909%1,i=Math.abs(tt(n*64,65,.45)),a=Math.sin(Math.min(1,r/.28)*Math.PI*.5)*B(1,.26,z(r,.2,.43))*B(1,.76,z(i,1.55,2.7));r>.86||r>.34&&i<1.15||et(t,7)>a||e.push([n,Math.max(.015,r)])}}const nt=(e,t,n)=>e+(t-e)*n;Object.fromEntries(O.map((e,t)=>[e,t]));const rt=()=>/* @__PURE__ */ new Float64Array(3),U=()=>/* @__PURE__ */ new Float64Array(9),it=(e,t,n)=>Math.sqrt(e*e+t*t+n*n);function W(e,t,n,r,i,a,o){let s=it(t,n,r)||1;t/=s,n/=s,r/=s;let c=i*t+a*n+o*r;i-=t*c,a-=n*c,o-=r*c;let l=it(i,a,o)||1;i/=l,a/=l,o/=l,e[0]=i,e[3]=a,e[6]=o,e[1]=t,e[4]=n,e[7]=r,e[2]=a*r-o*n,e[5]=o*t-i*r,e[8]=i*n-a*t}var at=class{body;pelvis=rt();spine;neck;head;legs;arms;balls;seatedBalls;riseTravel;hem;spread;half;ahead;phone;hairTie;grips;handBind;constructor(e){this.body=e;let t=e.joints,n=e=>Float64Array.from(t[e]);if(this.spine=n(`spine`),this.neck=n(`neck`),this.head=n(`head`),e.extra?.kind===`tail`){let[t,n,,r,i]=e.extra.rows[0];this.hairTie=Float64Array.of(n,t,(r+i)/2)}let r=(e,t,n)=>{let r=U(),i=U(),a=Math.abs(t[1]-e[1])>0,o=[t[0]-e[0],t[1]-e[1],t[2]-e[2]],s=[n[0]-t[0],n[1]-t[1],n[2]-t[2]];return W(r,o[0],o[1],o[2],a?-o[1]:1,o[0],0),W(i,s[0],s[1],s[2],-s[1],s[0],0),{a:e,b:t,c:n,upper:Math.hypot(...o),lower:Math.hypot(...s),fa:r,fb:i}};this.legs=[`R`,`L`].map(e=>r(n(`hip`+e),n(`knee`+e),n(`ankle`+e))),this.arms=[`R`,`L`].map(e=>r(n(`shoulder`+e),n(`elbow`+e),n(`wrist`+e))),this.balls=[`R`,`L`].map(e=>n(`ball`+e));let i=this.legs[0].upper*.94;this.seatedBalls=this.balls.map(([e,t,n],r)=>Float64Array.of(e*1.15,t,n-i+(r?.05:-.02)));for(let e=0;e<3;e++)this.pelvis[e]=(this.legs[0].a[e]+this.legs[1].a[e])/2;let a=e.torso[e.torso.length-1][0];this.hem=this.legs.map(t=>{let n=e.skirt?a:t.b[1],r=m((t.b[1]-n)/(t.b[1]-t.c[1]),0,1),i=m((t.a[1]-n)/(t.a[1]-t.b[1]),0,1),o=rt(),s=U();for(let e=0;e<3;e++)o[e]=r?nt(t.b[e],t.c[e],r):nt(t.a[e],t.b[e],i);W(s,o[0]-t.a[0],o[1]-t.a[1],o[2]-t.a[2],1,0,0);let c=U();W(c,t.b[0]-t.a[0],t.b[1]-t.a[1],t.b[2]-t.a[2],1,0,0);let l=t.a[2]-V(e.torso,t.a[1]-.5*t.upper,3);return{p:o,f:s,below:r,along:i,thigh:c,compression:m(.108/Math.max(.06,l),.57,1)}});let o=this.arms[0].a[1]-this.arms[0].upper-this.arms[0].lower,s=0;for(let t of e.torso)t[0]>o-.12&&t[0]<o+.25&&(s=Math.max(s,(t[2]-t[1])/2));this.spread=Math.asin(m((s+.056-this.arms[0].a[0])/(this.arms[0].upper+this.arms[0].lower),.078,.45)),this.half=(this.balls[0][0]-this.balls[1][0])/2,this.ahead=-this.balls[0][2],this.riseTravel=-(this.seatedBalls[0][2]+this.seatedBalls[1][2])/2-this.ahead;let c=function(e){let[t,n,r,i,a,o]=e.hands[0],s=a,c=-i,l=o*.56;return{x:t+i*l+s*.031,y:n+a*l+c*.031,z:r-.006,dx:i,dy:a,nx:s,ny:c}}(e);this.phone=Float64Array.of(c.x,c.y,c.z),this.grips=[H(e,0),H(e,1)],this.handBind=this.grips.map(e=>{let t=U();return W(t,-e[2],-e[6],0,e[6],-e[2],0),t})}};e.grip,[...e.riddenSeat],e.pedalX,e.crank[0],e.crank[1],e.crank[2];const ot=`
  uniform float uSnowCover;
  float settledSnow(float broad, float mid, float grain, float shelter) {
    float drift = .72 * broad + .56 * mid + .26 * grain + shelter;
    return uSnowCover * smoothstep(.12, .83, uSnowCover + drift);
  }
  vec3 powder(float mid, float grain, float joint) {
    return vec3(.62, .68, .74) * (1. + .17 * mid + .22 * grain - .12 * joint);
  }`,st=new b.Mesh(new b.PlaneGeometry(2,2));st.frustumCulled=!1,new b.OrthographicCamera(-1,1,1,-1,0,1);const ct=`varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;new b.ShaderMaterial({uniforms:{map:{value:null}},vertexShader:ct,depthTest:!1,depthWrite:!1,blending:b.NoBlending,fragmentShader:`uniform sampler2D map; varying vec2 vUv; void main() { gl_FragColor = texture2D(map, vUv); }`}),new b.ShaderMaterial({uniforms:{map:{value:null},bump:{value:1},px:{value:1/1024}},vertexShader:ct,depthTest:!1,depthWrite:!1,blending:b.NoBlending,fragmentShader:`
    uniform sampler2D map; uniform float bump, px; varying vec2 vUv;
    float h(vec2 o) { vec3 c = textureLod(map, fract(vUv + o * px), 0.).rgb; return sqrt(dot(c, vec3(.3, .59, .11))); }
    void main() {
      float c = h(vec2(0.));
      float l = h(vec2(-1., 0.)), r = h(vec2(1., 0.)), d = h(vec2(0., -1.)), u = h(vec2(0., 1.));
      float l2 = h(vec2(-3., 0.)), r2 = h(vec2(3., 0.)), d2 = h(vec2(0., -3.)), u2 = h(vec2(0., 3.));
      vec2 g = vec2(l - r, d - u) * 2.2 + vec2(l2 - r2, d2 - u2) * 1.4;
      vec3 n = normalize(vec3(g * bump, 1.));
      gl_FragColor = vec4(n.xy * .5 + .5, c, clamp(abs(c - (l + r + d + u + l2 + r2 + d2 + u2) / 8.) * 6., 0., 1.));
    }`});const lt=/* @__PURE__ */ `asphalt.asphalt-old.pavers.klinker.grass.earth.cobbles.brick-red.brick-dark.brick-buff.stucco.plaster-worn.limestone.concrete.tiles-clay.slate.roof-flat.quay.bark.wood.metal-painted.rust.meadow.forest-floor.sand.ballast.court.concrete-road.station-stone.station-concrete.tunnel-lining.tactile-yellow.galvanized-steel.dark-steel.train-shell.train-seat.train-floor.concrete-sleeper`.split(`.`),G=lt.length+14,K=e=>lt.indexOf(e),q={uSurf:{value:null},uSurfN:{value:null},uSurfA:{value:Array.from({length:G},()=>new b.Vector4(1,1,.9,0))},uSurfB:{value:Array.from({length:G},()=>new b.Vector3(1,1,1))}},J=`
  precision highp sampler2DArray;
  uniform sampler2DArray uSurf, uSurfN;
  uniform vec4 uSurfA[${G}];
  uniform vec3 uSurfB[${G}];
  /** Texture relative to its own average: multiply by the colour you want the surface to have. p is in metres. */
  vec3 surfTone(vec2 p, int l) { return texture(uSurf, vec3(p * uSurfA[l].xy, float(l))).rgb * uSurfB[l]; }
  vec3 surfColor(vec2 p, int l) { return texture(uSurf, vec3(p * uSurfA[l].xy, float(l))).rgb; }
  /** xy = slope, z = height, w = fine contrast */
  vec4 surfBump(vec2 p, int l) { vec4 b = texture(uSurfN, vec3(p * uSurfA[l].xy, float(l))); b.xy = b.xy * 2. - 1.; return b; }
  /** Bend a view-space normal by a slope given along the directions in which p.x and p.y grow. */
  vec3 surfBend(vec3 N, vec3 viewPos, vec2 p, vec2 s) {
    vec3 q0 = dFdx(viewPos), q1 = dFdy(viewPos); vec2 st0 = dFdx(p), st1 = dFdy(p);
    vec3 a = cross(q1, N), b = cross(N, q0);
    vec3 T = a * st0.x + b * st1.x, B = a * st0.y + b * st1.y;
    float d = max(dot(T, T), dot(B, B));
    return d == 0. ? N : normalize(N * sqrt(max(1. - dot(s, s), .05)) + (T * s.x + B * s.y) * inversesqrt(d));
  }`;({}),new b.Matrix4,new b.Matrix3,new b.Vector3,new b.Vector3,new b.Vector3;const{smoothstep:ut,clamp:dt}=b.MathUtils;Array.from({length:8},()=>new b.Vector4),Array.from({length:8},()=>new b.Vector4),Array.from({length:8},()=>new b.Color),Array.from({length:4},()=>new b.Matrix4),[,,,,].fill(null);const en={uTrackN:{value:0},uTrack:{value:Array.from({length:16},()=>new b.Vector4)},uTread:{value:Array.from({length:16},()=>new b.Vector4)}};`${Array.from({length:4},(e,t)=>`if (i == ${t}) return texture(uCarShadow[${t}],uv);`).join(`
    `)}`;const{floor:tn,abs:nn,min:rn,max:an,round:on,sqrt:sn,sin:cn,cos:ln,PI:un,imul:dn}=Math;2*un,b.ShaderChunk.opaque_fragment+=`
#ifdef USE_FOG
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, vFogDepth));
#endif`,b.ShaderChunk.fog_fragment=``;{let e=b.ShaderChunk.shadowmap_pars_fragment,t=e.indexOf(`float getShadow( sampler2DShadow`),n=e.indexOf(`float phi = interleavedGradientNoise( gl_FragCoord.xy ) * PI2;`,t),r=e.indexOf(`) * 0.2;`,n);t>=0&&n>t&&r>n&&r<e.indexOf(`return mix(`,t)&&(b.ShaderChunk.shadowmap_pars_fragment=e.slice(0,n)+`
      shadow = texture(shadowMap, shadowCoord.xyz);
      if (shadowRadius > 0.0) {
        vec2 stepUV = radius * 0.4472135955;
        #define SHADOW_TAP(x, y) texture(shadowMap, vec3(shadowCoord.xy + vec2(x, y) * stepUV, shadowCoord.z))
        shadow = shadow * .20
          + (SHADOW_TAP(2., 1.) + SHADOW_TAP(-2., -1.) + SHADOW_TAP(-1., 2.) + SHADOW_TAP(1., -2.)) * .12
          + (SHADOW_TAP(1., 3.) + SHADOW_TAP(-1., -3.) + SHADOW_TAP(3., -1.) + SHADOW_TAP(-3., 1.)) * .08;
        #undef SHADOW_TAP
      }`+e.slice(r+8))}const Y=`
  uniform int uLampN; uniform vec4 uLamp[24]; uniform vec3 uLampCol[24];
  /** Light from the street lamps that falls on a surface */
  vec3 lampLight(vec3 at, vec3 n) {
    vec3 sum = vec3(0.);
    for (int i = 0; i < 24; i++) {
      if (i >= uLampN) break;
      vec3 d = uLamp[i].xyz - at; float r2 = dot(d, d);
      if (r2 < 900.) { float k = 1. - r2 * r2 / 810000.; sum += uLampCol[i] * uLamp[i].w * max(0., dot(n, d)) / (r2 * sqrt(r2)) * k * k; }
    }
    return sum;
  }`,er={uTime:{value:0},uWind:{value:1},uWindDirection:{value:120},uGusts:{value:0},uRain:{value:0},uSnowCover:{value:0},uHail:{value:0},uWetness:{value:0},uNight:{value:0},uSunDir:{value:new b.Vector3(.4,.6,.3)},uSunCol:{value:new b.Color(1,.9,.75)},uHorizon:{value:new b.Color(.75,.8,.85)},uZenith:{value:new b.Color(.25,.45,.75)},uFog:{value:new b.Vector2(120,640)},uNoise:{value:null},uLampN:{value:0},uLamp:{value:Array.from({length:24},()=>new b.Vector4)},uLampCol:{value:Array.from({length:24},()=>new b.Color)}};er.uNoise.value=function(){let e=8117,t=()=>(e=e*16807%0x7fffffff)/0x7fffffff,n=/* @__PURE__ */ new Uint8Array(262144),r=e=>{let n=Float32Array.from({length:e*e},()=>t());return(t,r)=>{let i=t/256*e,a=r/256*e,o=Math.floor(i),s=Math.floor(a),c=e=>e*e*(3-2*e),l=c(i-o),u=c(a-s),d=(t,r)=>n[t%e+r%e*e];return(d(o,s)*(1-l)+d(o+1,s)*l)*(1-u)+(d(o,s+1)*(1-l)+d(o+1,s+1)*l)*u}},i=()=>[r(8),r(32),r(128)],a=[i(),i(),i()],o=r(128);for(let e=0;e<256;e++)for(let r=0;r<256;r++){let i=(r+e*256)*4;a.forEach(([t,a,o],s)=>{n[i+s]=255*(t(r,e)*.4+a(r,e)*.32+o(r,e)*.28)}),n[i+3]=255*(.35*t()+.65*o(r,e))}let s=new b.DataTexture(n,256,256);return s.wrapS=s.wrapT=b.RepeatWrapping,s.minFilter=b.LinearMipmapLinearFilter,s.magFilter=b.LinearFilter,s.generateMipmaps=!0,s.anisotropy=8,s.needsUpdate=!0,s}();function X(e,t,n){return e.onBeforeCompile=e=>{Object.assign(e.uniforms,er),n(e)},e.customProgramCacheKey=()=>t,e}const Z=new b.DataTexture(function(e=512){let t=17393,n=()=>(t=t*16807%0x7fffffff)/0x7fffffff,r=t=>(t+e)%e,i=(t,n)=>r(n)*e+r(t),a=new Float32Array(e*e),o=new Uint8ClampedArray(e*e*4);for(let e=0;e<a.length;e++)a[e]=n()*.32,o[4*e+2]=58+85*n(),o[4*e+3]=20+48*n();for(let t=0;t<e*e/12;t++){let t=Math.floor(n()*e),r=Math.floor(n()*e),s=.8+5*n()**3,c=1+n(),l=n()*Math.PI,u=Math.cos(l),d=Math.sin(l),f=.35+.18*s+.3*n(),p=78+170*n(),m=65+175*n(),h=Math.ceil(s);for(let e=-h;e<=h;e++)for(let l=-h;l<=h;l++){let h=(u*l-d*e)/s,g=(d*l+u*e)*c/s,_=h*h+g*g+.14*n();if(_>=1)continue;let v=i(t+l,r+e),y=f*Math.min(1-_*.26,(1-_)*2)+.11*n();y<a[v]||(a[v]=y,o[v*4+2]=p*(.85+.21*n()),o[v*4+3]=m*(1-.6*_))}}for(let t=0;t<e;t++)for(let n=0;n<e;n++){let e=i(n,t)*4;o[e]=127.5+70*(a[i(n-1,t)]-a[i(n+1,t)]),o[e+1]=127.5+70*(a[i(n,t-1)]-a[i(n,t+1)])}return new Uint8Array(o.buffer)}(),512,512);Z.wrapS=Z.wrapT=b.RepeatWrapping,Z.minFilter=b.LinearMipmapLinearFilter,Z.magFilter=b.LinearFilter,Z.generateMipmaps=!0,Z.anisotropy=8,Z.needsUpdate=!0;const tr={uChips:{value:Z},uMirror:{value:null},uStreetDepth:{value:null},uMirrorM:{value:new b.Matrix4},uHasMirror:{value:0},uRoadMirrorY:{value:0}},nr=`
  vec3 snowClumps(vec2 wp, vec2 warp) {
    mat2 turn = mat2(.8, .6, -.6, .8);
    vec4 c = texture2D(uChips, turn * wp * .157 + warp * .019);
    return vec3((c.rg - .5) * turn, dot(c.ba - vec2(.52, .37), vec2(.83, .67)));
  }
  float snowCoverage(float settled) {
    // At depth the separate patches join up, hiding the colour of the
    // substrate. Retain the original thin dusting at low cover.
    return mix(settled, smoothstep(.04, .56, settled), .94 * smoothstep(.15, .73, uSnowCover));
  }`;function rr(e=!1){let t=new b.MeshStandardMaterial({vertexColors:!0,side:b.DoubleSide,depthTest:!1,depthWrite:!1});return Object.assign(t,e?{stencilWrite:!0,stencilRef:2,stencilFunc:b.EqualStencilFunc}:{stencilWrite:!0,stencilRef:0,stencilFunc:b.AlwaysStencilFunc,stencilZPass:b.ReplaceStencilOp,stencilZFail:b.ReplaceStencilOp}),X(t,`ground-wet-v9`,e=>{Object.assign(e.uniforms,q,tr,en),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
attribute float kind; attribute vec2 guv; flat varying float vKind, vMarkHalf; varying vec2 vGuv; varying vec3 vGw;`).replace(`#include <beginnormal_vertex>`,`vec3 objectNormal = vec3(0., 1., 0.);`).replace(`#include <begin_vertex>`,`#include <begin_vertex>
vKind = kind; vMarkHalf = abs(guv.y); vGuv = guv; vGw = (modelMatrix * vec4(position, 1.)).xyz;`),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>
        ${J}
        ${Y}
        ${ot}

  uniform float uTime, uRain, uHail;
  vec3 impactSeed(vec3 p) {
    p = fract(p * vec3(.1031, .1030, .0973));
    p += dot(p, p.yzx + 33.33);
    return fract((p.xxy + p.yzz) * p.zyx);
  }
  vec3 impact(vec2 p, float pixel, float rate, float amount, float ice) {
    // One asynchronous clock per cell. Vary density by admitting more hits
    // without retiming or moving the ones already in flight.
    vec2 id = floor(p);
    float tick = uTime * rate + impactSeed(vec3(id, -3.7)).z;
    float age = fract(tick);
    vec3 seed = impactSeed(vec3(id, floor(tick)));
    float hit = smoothstep(0., .3, amount * 1.3 - seed.z) * smoothstep(0., .07, age);
    vec2 q = fract(p) - .5 - (seed.xy - .5) * .46;
    float r = length(q);
    // Fade completely inside the cell. Broaden both sides of the wave by
    // the pixel footprint and lose contrast as they become unresolved.
    float width = .027 + .6 * pixel, d = r - .245 * age;
    hit *= (1. - smoothstep(.21, .27, r)) * (1. - smoothstep(.32, 1., age));
    hit *= (1. - smoothstep(.045, .15, pixel)) * .027 / width;
    float crest = 1. - smoothstep(0., width, abs(d));
    float trough = 1. - smoothstep(0., width, abs(d + .049));
    float slope = (crest - .86 * trough) * (.031 + .022 * ice);
    float splash = (1. - smoothstep(.05, .26, age)) * (1. - smoothstep(.01, .04 + width + .02 * ice, r));
    return hit * vec3(q * (slope / max(.025, r)), splash * (.24 + .25 * ice) + .011 * crest);
  }
  vec3 pavementImpacts(vec2 wp, float w) {
    vec3 drops = vec3(0.);
    if (uRain > 0.) {
      drops = impact(wp / .46, w / .46, 2.1, uRain, 0.);
      if (w < .042) {
        mat2 turn = mat2(.8, .6, -.6, .8);
        vec3 fine = impact(turn * wp / .28 + 7.4, w / .28, 3.2, uRain, 0.);
        drops += vec3(fine.xy * turn, fine.z);
      }
    }
    if (uHail > 0.) drops += impact(wp / .54 + 13.1, w / .54, 2.45, uHail, 1.);
    return drops;
  }
        uniform int uTrackN; uniform vec4 uTrack[16], uTread[16];
        uniform sampler2D uNoise, uChips, uMirror, uStreetDepth; uniform mat4 uMirrorM;
        uniform float uWetness, uHasMirror, uRoadMirrorY; flat varying float vKind, vMarkHalf; varying vec2 vGuv; varying vec3 vGw;
        ${nr}`).replace(`#include <color_fragment>`,`
  vec2 wp = vGw.xz;
  vec4 fines = texture2D(uNoise, wp * .83) - .5;
  vec3 patches = texture2D(uNoise, wp * .11 + .3).rgb - .5;
  vec3 grade = texture2D(uNoise, wp * .017).rgb - .5;
  float grain = fines.a, mid = patches.g, broad = grade.b;
  float w = max(fwidth(wp.x), fwidth(wp.y));
  vec2 ribbonPixel = fwidth(vGuv);
  vec3 g = vColor.rgb * vColor.rgb;
  float gRough = .9, joint = 0., coat = 0.; vec2 gSlope = vec2(0.);
  int kind = int(floor(vKind + .5));
  bool asphalt = kind == 0 || kind == 1;
  bool blocks = kind == 2 || kind == 3 || kind == 6 || kind == 13 || kind == 17 || kind >= 28;
  bool paved = asphalt || blocks || kind == -2 || kind == 26 || kind == 27;
  // build.ts lays a dark cast channel below pavement height, with the
  // lighter concrete-road finish also used for entire carriageways.
  float gutter = kind == 27 && vGw.y < -.005 ? 1. - smoothstep(.15, .21, g.g) : 0.;
  if (kind >= 0) {
    vec2 p = vGuv;
    vec4 b = surfBump(p, kind);
    vec3 tone = surfTone(p, kind);
    bool loose = asphalt || kind == 4 || kind == 5;
    if (loose) {
      // Materials without a pattern of their own: blend with a turned, larger copy so the tile never shows.
      mat2 turn = mat2(.8, .6, -.6, .8);
      vec2 r = turn * p * .67 + 17.3;
      float m = smoothstep(-.12, .12, mid + broad * .6);
      tone = mix(tone, surfTone(r, kind), m);
      vec4 b2 = surfBump(r, kind);
      b = mix(b, vec4(b2.xy * turn, b2.zw), m);
    }
    g *= asphalt ? mix(vec3(1.), tone, .81) : tone;
    gSlope = b.xy; gRough = uSurfA[kind].z + b.w * .11 + patches.r * .15;
    if (blocks) {
      // Follow the actual bond in each paving photo, including local surfaces.
      // Relative tone approaches one as the joints fall below a pixel.
      float shade = dot(tone, vec3(.3, .59, .11));
      joint = 1. - smoothstep(.49, .95, shade - min(length(b.xy), .5) * .24);
      gSlope *= .83 + .28 * joint;
      gRough += .14 * joint - .095 * smoothstep(1.02, 1.5, shade);
    } else if (kind == 27) {
      // Narrow transverse cuts in the pour. Integrate their width along
      // the ribbon so they recede without turning into dark dashed lines.
      float course = mix(3.8, 1.25, gutter);
      float cut = (fract((p.x + .007 * fines.r) / course + .5) - .5) * course;
      float px = max(.001, ribbonPixel.x);
      joint = (1. - smoothstep(.002, .009 + px * .5, abs(cut))) * min(1., .017 / px);
      gSlope.x -= sign(cut) * joint * .35;
      g *= 1. - .45 * joint;
      g *= 1. - gutter * smoothstep(-.15, .28, mid + .5 * fines.r) * vec3(.19, .23, .3);
    }
    if (asphalt) {
      // Oxidised binder, deposits and tyre polish survive at the scale
      // where individual chips have already disappeared into the mipmap.
      float stain = smoothstep(.1, .31, grade.r + patches.b * .54 + grain * .17);
      float track = 1. - smoothstep(.08, .46, abs(abs(vGuv.y) - .85 + grade.g * .2 + mid * .07));
      float scuff = smoothstep(-.22, .27, mid + .7 * broad + .37 * fines.g);
      g *= (1.04 + .28 * scuff + .3 * broad) * (1. - .31 * stain) * (1. - .09 * track);
      g *= 1. + vec3(.17, .04, -.12) * (patches.r + .7 * grade.g);
      gRough -= .21 * stain + .12 * track + .07 * scuff;
    } else if (kind == 4 || kind == 22) {
      g *= 1. + mid * .4 + broad * .5;
      g = mix(g, g * vec3(1.25, 1.06, .62), clamp(broad * 1.7 + .2, 0., 1.) * .55);
    } else {
      g *= 1. + mid * .31 + broad * .27 + fines.r * .13;
      g *= 1. - vec3(.24, .16, .3) * smoothstep(.12, .35, mid + broad * .6) * (.44 + .53 * joint);
    }
  } else if (kind != -2) {
    g *= 1. + grain * .22 + mid * .15 + broad * .15;
    gRough = .82;
  }
  // Mineral grains are locked to world metres even where two road strips overlap.
  // Mipmaps remove subpixel glints before they can crawl during a tracking shot.
  float pool = 0., damp = 0., slick = 0.;
  vec2 grit = vec2(0.);
  if (paved) {
    vec4 chip = texture2D(uChips, wp / .512);
    float coarse = kind <= 1 ? 1. : kind == 26 ? .24 : .54;
    if (kind == -2) {
      // Paint quads carry metres across the stripe, including wide crossings.
      // The thin edges flake first; chips expose rough, dark aggregate.
      vec4 b = surfBump(wp, 0);
      float rim = 1. - smoothstep(.001, .012 + .38 * ribbonPixel.y, vMarkHalf - abs(vGuv.y));
      rim *= 1. - smoothstep(.009, .055, ribbonPixel.y);
      float flake = .93 * grain + .56 * fines.r + .52 * mid + .54 * (chip.b - .52) + .42 * (b.z - .6);
      float blur = .05 + .13 * smoothstep(.004, .036, w);
      coat = 1. - smoothstep(.21 - blur, .21 + blur, flake + .23 * rim);
      g = mix(vec3(.115) * (.98 + .65 * (b.z - .6)), g * (1. + .24 * fines.b), coat);
      grit = b.xy * (1. - .63 * coat);
      gRough = mix(.87, .56 + fines.g * .24, coat);
      coarse -= .61 * coat;
    }
    grit += (chip.rg - .5) * coarse;
    g *= 1. + (chip.b - .52) * .72 * coarse;
    gRough += (.37 - chip.a) * .38 * coarse;
    if (uWetness > 0.) {
      // Warp the long depressions with the local grade. The same waterline
      // crosses road strips, paint and junctions regardless of their UVs.
      float wet = min(uWetness, 1.);
      vec2 drainage = mat2(.96, .28, -.28, .96) * wp + grade.rg * .8;
      vec3 dip = texture2D(uNoise, drainage * vec2(.036, .064) + .13).rgb - .5;
      float basin = mid * .52 + broad * .56 + dip.r * .94;
      // Concrete exposed beside the kerb collects silt and drains unevenly.
      float channel = gutter * max(0., .19 + dip.b * .58 + patches.r * .32);

      // A second size of stone breaks up the half-metre repeat. Proud faces
      // interrupt the shallow edges but disappear under deeper, still water.
      mat2 turn = mat2(.8, .6, -.6, .8);
      vec4 stone = texture2D(uChips, turn * wp * .79 + dip.gb * .12);
      float relief = (stone.b - .53) * .14 + (chip.b - .53) * .09 - fines.r * .18 - grain * .1;
      float runoff = smoothstep(.44, 1., uRain) * wet;
      float level = basin + channel - relief + wet * .47 - .585 - (blocks ? .14 : 0.) + .215 * runoff;
      // Resolve the shore as fractional coverage of the rough aggregate.
      // In heavy rain even the crowns carry a broken, reflective sheet.
      float fringe = .035 + min(w * .96, .14) + .043 * runoff;
      float fill = smoothstep(.12, .55, wet);
      pool = fill * smoothstep(-fringe, fringe, level);
      slick = fill * smoothstep(-.21 - .12 * runoff, .025, level);
      damp = max(pool, smoothstep(0., .87, wet) * smoothstep(-.5, .22, basin + channel + wet * .52));

      // Wet binder darkens around the lighter aggregate. Keep the actual
      // paving bond porous, including on locally supplied block textures.
      // Preserve the diffuse return of exposed aggregate and tile faces in
      // shadow. Only the binder and recessed mortar saturate this deeply.
      float absorption = asphalt || kind == -2 ? .49 - .23 * coat : .35;
      if (blocks) absorption += .025 + patches.b * .22 + dip.g * .17;
      g *= (1. - damp * absorption) * (1. - pool * .08) * (1. - damp * joint * .42);
      g *= 1. - damp * gutter * vec3(.22, .31, .4);
      float exposed = coarse * damp * (1. - pool);
      vec3 mineral = mix(vec3(.86, .94, 1.), vec3(1.35, 1., .57), smoothstep(-.2, .2, fines.b + patches.r * .5));
      g *= 1. + exposed * ((stone.b - .53) * .9 + smoothstep(.57, .86, stone.b) * mineral * .7);
      grit += (stone.rg - .5) * turn * (.72 * exposed);

      float polish = dip.g * .32 + grain * .14 + (chip.a - .39) * .3 + (stone.a - .34) * .23;
      float filmRough = clamp(.45 + .22 * (gRough - .79) - polish - basin * .16 - slick * .11, blocks ? .29 : .2, .71);
      gRough = mix(gRough, mix(filmRough, .71, joint), damp);
      gRough = mix(gRough, .11 + .045 * dip.b + .04 * (1. - smoothstep(0., .13, level)), pool);
      gSlope *= (1. + damp * (.65 * joint - .23)) * (1. - pool * .97);
    }
  } else if (uWetness > 0.) {
    // Soil, ballast and vegetation absorb water without a standing sheet.
    float soak = min(1., uWetness * (1. + mid + .44 * fines.r));
    g *= 1. - soak * (kind == 5 || kind == 24 ? .43 : .23);
    gRough = mix(gRough, .65 + .22 * patches.b, soak);
  }
  diffuseColor.rgb = g;
  if (uSnowCover > 0.) {
    vec3 clump = snowClumps(wp, patches.rb);
    bool road = asphalt || kind == -2 || (kind == 27 && gutter < .5) || (blocks && vGw.y < -.005);
    float shelter = (road ? -.1 : .1 * gutter) + .12 * joint - .26 * pool + .24 * clump.z;
    float snow = snowCoverage(settledSnow(broad, mid, grain, shelter));
    float bank = 0., bankSlope = 0.;
    if (road) {
      // Across the tyre, project a compressed core and a ridge of displaced
      // powder. Filter across the ribbon, even when looking far along it.
      float lateral = abs(vGuv.y) - .85 + .18 * broad + .11 * mid + .066 * fines.g + .061 * clump.z;
      float tyre = abs(lateral);
      float feather = min(.22, .5 * ribbonPixel.y);
      float resolved = 1. - smoothstep(.16, .6, ribbonPixel.y);
      float rut = (1. - smoothstep(.093 - feather, .2 + feather, tyre)) * resolved;
      bank = (1. - rut) * (1. - smoothstep(.17, .32 + feather, tyre)) * snow * resolved;
      bankSlope = sign(lateral * vGuv.y) * bank * (.54 * smoothstep(.14, .25, tyre) - .32);
      // Compacted ice takes a polish even on a dry day. Only an existing
      // water film can supply meltwater or activate the street reflection.
      float pressure = snow * rut;
      gRough = mix(gRough, min(gRough, .27 + .16 * fines.r + .18 * clump.z), pressure);
      gSlope *= 1. - .84 * pressure;
      grit *= 1. - .73 * pressure;
      pool = max(pool, damp * pressure * smoothstep(.08, .64, uWetness));
      snow *= 1. - rut * clamp(.91 + .21 * clump.z + .13 * grain, .66, .99);
    }
    vec3 frost = powder(mid, grain, joint * (1. - snow)) * clamp(.99 + clump.z * .57 + .21 * fines.g + .1 * bank, .62, 1.26);
    diffuseColor.rgb = mix(g, frost, snow);
    gRough = mix(gRough, .91 + .08 * fines.g, snow);
    gSlope *= 1. - .94 * snow;
    gSlope.y += bankSlope;
    grit = mix(grit, clump.xy * (1.6 + .61 * bank), snow);
    damp *= 1. - snow; slick *= 1. - snow; pool *= 1. - snow;
    joint *= 1. - snow;
  }

  vec2 ripple = vec2(0.);
  float disturbance = 0.;
  if (damp > 0. && uTrackN > 0) {
    float wake = 0.;
    for (int i = 0; i < uTrackN; i++) {
      vec4 tyre = uTrack[i], tread = uTread[i];
      vec2 d = wp - tyre.xy, across = vec2(-tyre.w,tyre.z);
      float along = -dot(d,tyre.zw), width = tread.x;
      if (abs(vGw.y - tread.w) > .05 || along < -.12 || along > tread.y) continue;
      float side = dot(d,across) + .027*fines.g;
      float bank = abs(side) - width - .038*along;
      float edge = min(.14,w*.45);
      float hit = tread.z * smoothstep(-.12,.06,along) * (1. - smoothstep(.1,1.,along/tread.y));
      wake = max(wake, hit * (1. - smoothstep(-.045-edge,.04+edge,bank)));
      ripple += across * sign(side) * hit * .064 * (1. - smoothstep(.01,.08+edge,abs(bank)));
    }
    pool *= 1. - .77*wake;
    gRough += wake * (.105 + .11*grain);
    ripple += wake * .048 * fines.rg;
  }
  if (damp > 0. && (uRain > 0. || uHail > 0.)) {
    // Above the resolution limit, the same drops broaden the reflected lobe.
    float water = damp * mix((.32 + .46 * slick) * (1. - .65 * joint), 1., pool);
    disturbance = water * min(1., uRain + .75 * uHail);
    gRough += .085 * disturbance;
    if (w < .081) {
      vec3 drops = pavementImpacts(wp, w);
      ripple += drops.xy * water;
      // Aeration scatters incident light on the crest, also where the
      // reflected street is dark. Limit the brief opaque core of a splash.
      float froth = min(.78, drops.z * 6.8) * mix(damp, water, .5);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74, .79, .84), froth);
    }
  }
`).replace(`#include <roughnessmap_fragment>`,`float roughnessFactor = clamp(gRough, .08, 1.);`).replace(`#include <normal_fragment_begin>`,`float faceDirection = 1.; vec3 normal = normalize((viewMatrix * vec4(0., cameraPosition.y < 0. ? -1. : 1., 0., 0.)).xyz); vec3 nonPerturbedNormal = normal;`).replace(`#include <normal_fragment_maps>`,`
        normal = surfBend(normal, -vViewPosition, vGuv, gSlope * clamp(1.4 - w * 9., 0., 1.));
        // The small facets left between impacts spread point highlights
        // along the grazing axis even beyond the resolved ripple field.
        vec2 capillary = disturbance * (.18 * fines.rg + .08 * patches.rb + .23 * vec2(grain,fines.b));
        normal = surfBend(normal, -vViewPosition, wp, grit * (.54 - .42 * pool) + capillary + ripple);
        vec3 groundNormal = (vec4(normal, 0.) * viewMatrix).xyz;`).replace(`#include <opaque_fragment>`,`
        // Occlude the broad sky reflection in the pores between wet stones.
        // Direct specular stays intact so glints take their colour from the light.
        float occlusion = (1. - pool) * max(.42 * joint, damp * mix(.27, .61, smoothstep(.18, .54, gRough + joint)));
        outgoingLight -= reflectedLight.indirectSpecular * occlusion;
        if (damp > .001 && uHasMirror > .5 && cameraPosition.y > vGw.y) {
          vec4 proj = uMirrorM * vec4(vGw, 1.);
          vec3 V = normalize(cameraPosition - vGw);
          vec4 ray = uMirrorM * vec4(-V.x, V.y, -V.z, 0.);
          if (vGw.y > uRoadMirrorY + .005) {
            // Sidewalks and flush lanes sit above the carriageway. Start at
            // infinity, then intersect the reflected ray with the measured
            // depth of the street. The oblique near plane is parallel to
            // the pavement, so sampled depth varies with height as well as
            // distance. Solve in homogeneous space before dividing by w.
            vec2 farUV = ray.xy / max(ray.w, .001);
            float z = textureLod(uStreetDepth, farUV, 0.).r;
            float denom = ray.z - z * ray.w;
            float t = abs(denom) > .00001 ? (z * proj.w - proj.z) / denom : -1.;
            proj = z < .99999 && t > 0. ? proj + ray * min(t, 120.) : ray;
          }
          if (proj.w > .001) {
            // Project world-space slopes through the mirror lens. A thin
            // coating follows the grain; on deep water only the drop field
            // and fine capillary waves remain. Keep street depth unperturbed.
            vec2 skin = (groundNormal.xz - ripple) * .033 + patches.rb * .004;
            skin += disturbance * (.039 * fines.rg + .016 * vec2(grain, fines.b));
            float tilt = dot(V.xz, ripple) + dot(V.xz, skin);
            vec2 slope = ripple + skin;
            vec4 delta = uMirrorM * vec4(V.y * slope.x, tilt, V.y * slope.y, 0.);
            vec2 bend = clamp(1.45 * (delta.xy - delta.w * proj.xy / proj.w) / max(.3, ray.w), -.028, .028);
            vec2 uv = proj.xy / proj.w + bend;
            // Leave room for the coarser of the two mip levels used by trilinear filtering.
            float lod = mix(1.75 + 3. * gRough - slick * .6, .21, pool) + (.8 + .5 * smoothstep(.012, .09, w)) * disturbance;
            vec2 inset = .5 * exp2(ceil(lod)) / vec2(textureSize(uMirror, 0));
            vec2 edge = min(uv, 1. - uv) - inset;
            float coverage = smoothstep(0., .035, min(edge.x, edge.y));
            if (coverage > 0.) {
              vec3 reflection = textureLod(uMirror, uv, lod).rgb;
              // Replace the broad sky lobe with the reflected street under
              // the film, leaving the sun and lamp highlights intact.
              float grazing = pow(1. - clamp(V.y + tilt, 0., 1.), 5.);
              float fresnel = mix(mix(.039, .022, pool), .94, grazing);
              float film = damp * (mix(.48, .17, smoothstep(.21, .52, gRough)) + slick * .28) * (1. - joint * .8);
              float amount = coverage * mix(film, .96, pool);
              vec3 skySpecular = reflectedLight.indirectSpecular * (1. - occlusion);
              outgoingLight += amount * (reflection * fresnel - skySpecular - totalDiffuse * fresnel);
            }
          }
        }
        #include <opaque_fragment>`).replace(`#include <lights_fragment_end>`,`#include <lights_fragment_end>
reflectedLight.directDiffuse += lampLight(vGw, groundNormal) * BRDF_Lambert(material.diffuseColor);`).replace(`#include <aomap_fragment>`,`#include <aomap_fragment>
        reflectedLight.indirectDiffuse *= (cameraPosition.y < 0. ? .35 : .74) * (1. - joint * .24);`)})}rr(),rr(!0);const ir=new b.MeshBasicMaterial({colorWrite:!1,depthWrite:!1,depthTest:!1,side:b.DoubleSide});Object.assign(ir,{stencilWrite:!0,stencilRef:2,stencilFunc:b.AlwaysStencilFunc,stencilZPass:b.ReplaceStencilOp});const ar=new b.MeshBasicMaterial({colorWrite:!1,side:b.DoubleSide});Object.assign(ar,{stencilWrite:!0,stencilRef:0,stencilFunc:b.EqualStencilFunc});const or=new b.MeshBasicMaterial({colorWrite:!1,side:b.DoubleSide});Object.assign(or,{stencilWrite:!0,stencilRef:2,stencilFunc:b.EqualStencilFunc}),X(new b.MeshStandardMaterial({vertexColors:!0,roughness:.85,shadowSide:b.DoubleSide}),`kerb-v2`,e=>{Object.assign(e.uniforms,q),e.uniforms.uChips=tr.uChips,e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
attribute vec4 kerb; varying vec2 vK; flat varying vec2 vKi; varying vec3 vGw; varying float vDeep;`).replace(`#include <begin_vertex>`,`#include <begin_vertex>
vK = kerb.xy; vKi = kerb.zw; vGw = (modelMatrix * vec4(position, 1.)).xyz; vDeep = -position.y;`),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>
      ${J}
      ${Y}
      ${ot}
      uniform sampler2D uNoise, uChips; uniform float uWetness; varying vec2 vK; flat varying vec2 vKi; varying vec3 vGw; varying float vDeep;
      ${nr}`).replace(`#include <color_fragment>`,`
      float paintKind = floor(vKi.y / 16. + .001), len = vKi.y - paintKind * 16.;
      // Course joints wander a few millimetres. Break up both the stone
      // division and the worn paint along that same boundary.
      vec4 fleck = texture2D(uNoise, vK * vec2(1.7, 2.8));
      float at = (vK.x + .013 * (fleck.r - .5) + .002 * (fleck.a - .5)) / len, id = floor(at);
      // Keep texture derivatives continuous at the joint. Fade the colour
      // difference between adjacent stones once a pair is subpixel.
      int kl = int(vKi.x + .5);
      float w = max(fwidth(vK.x), 1e-4), resolve = 1. - smoothstep(.4, 1.4, w / len);
      float own = mix(.5, fract(sin(id * 91.7) * 4375.5), resolve);
      vec3 g = vColor.rgb * mix(vec3(1.), surfTone(vK, kl), .84) * (.84 + .32 * own);
      vec4 stone = surfBump(vK, kl);
      vec4 chip = texture2D(uChips, vK / .48);
      float wear = fleck.g * .68 + texture2D(uNoise, vGw.xz * .31).g * .52;
      float edge = 1. - smoothstep(.005, .045, abs(vK.y - .115));
      float joint = abs(fract(at + .5) - .5) * len - .004 * (fleck.a - .5);
      float groove = (1. - smoothstep(.002, .008 + w * .5, joint)) * min(1., .016 / w);
      float nick = edge * (1. - smoothstep(.006, .045, joint)) * smoothstep(.48, .72, wear);
      float rough = .82 + stone.w * .12 + (.37 - chip.a) * .22 - edge * .13;
      float damage = wear + .14 * edge + .18 * nick + .21 * (chip.b - .5) + .08 * own + .17 * (fleck.r - .5);
      float intact = 0.;
      if (paintKind > .5) {
        vec3 a = paintKind < 1.5 ? vec3(.62) : paintKind < 2.5 ? vec3(.62, .4, .04) : paintKind < 3.5 ? vec3(.62) : vec3(.62, .4, .04);
        vec3 b = paintKind < 2.5 ? vec3(.022) : paintKind < 3.5 ? vec3(.42, .03, .025) : a;
        float odd = .5 + (mod(id, 2.) - .5) * resolve * smoothstep(0., w * .5, joint);
        float feather = .028 + .15 * smoothstep(.001, .012, w);
        intact = 1. - smoothstep(.79 - feather, .79 + feather, damage);
        g = mix(g, mix(b, a, odd) * (.78 + .34 * own + .23 * (fleck.b - .5)), intact);
        rough = mix(rough, .58, intact);
      }
      g *= 1. + (.74 - .35 * intact) * (chip.b - .5);
      g *= (1. - .64 * groove) * (1. - .31 * nick);
      // Splashes and dust gather where the stone meets the gutter; feet and tyres polish and darken the edge.
      float foot = smoothstep(.081, .119, vDeep + (fleck.g - .5) * .075);
      float cap = 1. - smoothstep(-.003, .017, vDeep);
      float damp = uWetness * clamp(.5 + .31 * cap + .47 * foot + .32 * groove + .61 * (wear - .6), .25, 1.);
      g *= mix(vec3(1.), vec3(.39, .45, .26), foot * (.5 + .42 * wear));
      rough = mix(rough, .29 + .15 * stone.w - .08 * intact + .23 * groove + .1 * foot, damp);
      diffuseColor.rgb = g * (1. - damp * (.42 - .17 * intact));
      float snow = 0.; vec2 capSlope = vec2(0.);
      if (uSnowCover > 0.) {
        float broad = texture2D(uNoise, vGw.xz * .017).b - .5;
        vec3 patches = texture2D(uNoise, vGw.xz * .11 + .3).rgb - .5;
        vec3 clump = snowClumps(vGw.xz, patches.rb);
        float settled = settledSnow(broad, patches.g, fleck.a - .5, .12 * groove + .24 * clump.z);
        snow = snowCoverage(settled) * (1. - smoothstep(.001, .02, vDeep - .016 * clump.z));
        vec3 frost = powder(patches.g, fleck.a - .5, groove * (1. - snow)) * clamp(.99 + clump.z * .57, .62, 1.26);
        diffuseColor.rgb = mix(diffuseColor.rgb, frost, snow);
        rough = mix(rough, .91, snow);
        capSlope = clump.xy * (.86 * snow);
      }`).replace(`#include <roughnessmap_fragment>`,`float roughnessFactor = clamp(rough, .12, 1.);`).replace(`#include <normal_fragment_maps>`,`
      vec2 edgeSlope = vec2(sign(fract(at) - .5) * (.46 * groove + .2 * nick), 0.);
      vec2 tooth = (chip.rg - .5) * (.62 - .33 * intact);
      vec2 relief = (stone.xy * .66 + tooth) * (1. - .37 * damp) + edgeSlope;
      normal = surfBend(normal, -vViewPosition, vK, relief * (1. - .92 * snow));
      if (uSnowCover > 0.) normal = normalize(normal + mat3(viewMatrix) * vec3(capSlope.x, 0., capSlope.y));`).replace(`#include <lights_fragment_end>`,`#include <lights_fragment_end>
reflectedLight.directDiffuse += lampLight(vGw, normalize((vec4(normal, 0.) * viewMatrix).xyz)) * BRDF_Lambert(material.diffuseColor);`).replace(`#include <aomap_fragment>`,`#include <aomap_fragment>
      float contact = max(foot * .52, groove * .46) * (1. - snow);
      reflectedLight.indirectDiffuse *= .74 * (1. - contact);
      reflectedLight.indirectSpecular *= 1. - contact;`)});const sr=new b.MeshBasicMaterial({colorWrite:!1,depthWrite:!1,depthTest:!1,side:b.DoubleSide});Object.assign(sr,{stencilWrite:!0,stencilRef:1,stencilFunc:b.AlwaysStencilFunc,stencilZPass:b.ReplaceStencilOp}),new b.MeshStandardMaterial({vertexColors:!0,roughness:.75});const cr={};function Q(e,t=!1,n=!1){let r=e?`platform`:t?`tunnel`:`concrete`,i=e?`metro-platform`:n?t?`metro-tunnel-sleeper`:`metro-sleeper`:t?`metro-tunnel-concrete`:`metro-concrete`,a=e?`varying vec3 vPlatform; flat varying float vGrainLayer; attribute vec4 surf;`:``,o=e?`varying vec3 vPlatform; flat varying float vGrainLayer;`:``,s=e?`int grainLayer=int(floor(vGrainLayer+.5));
      int chosen=grainLayer==${K(`station-stone`)}?${K(`station-stone`)}:grainLayer==${K(`tactile-yellow`)}?${K(`tactile-yellow`)}:grainLayer==${K(`galvanized-steel`)}?${K(`galvanized-steel`)}:grainLayer==${K(`dark-steel`)}?${K(`dark-steel`)}:${K(`station-concrete`)};
      faceUV = vPlatform.xz + vPlatform.y*vec2(.34,.72);
      mineral=surfBump(faceUV,chosen);
      tone=surfTone(faceUV,chosen);
      float strength=chosen==${K(`station-stone`)}?.78:chosen==${K(`tactile-yellow`)}?.74:chosen==${K(`galvanized-steel`)}?.62:chosen==${K(`dark-steel`)}?.58:.66;
      float relief=chosen==${K(`station-stone`)}?.22:chosen==${K(`tactile-yellow`)}?.34:chosen==${K(`galvanized-steel`)}?.28:chosen==${K(`dark-steel`)}?.26:.44;`:t&&!n?`faceUV = xy;
      mineral=surfBump(faceUV,${K(`tunnel-lining`)});
      tone=surfTone(faceUV,${K(`tunnel-lining`)});
      float strength=.55, relief=.46;`:n?`faceUV = xy;
      mineral=surfBump(faceUV,${K(`concrete-sleeper`)});
      tone=surfTone(faceUV,${K(`concrete-sleeper`)});
      float strength=.74, relief=.46;`:`faceUV = xy * .39;
      mineral=surfBump(faceUV,${K(`concrete`)});
      tone=surfTone(faceUV,${K(`concrete`)});
      float strength=.39, relief=.32;`;return X(new b.MeshStandardMaterial({vertexColors:!0,roughness:.74}),i,n=>{Object.assign(n.uniforms,q,function(e){return cr[e]??={uTRCol:{value:null},uTRRelief:{value:null},uTRMasks:{value:null},uTRRepeat:{value:new b.Vector2(1,1)},uTROn:{value:0}}}(r)),n.vertexShader=n.vertexShader.replace(`#include <common>`,`#include <common>
varying vec3 vRailWorld; ${a}`).replace(`#include <begin_vertex>`,`#include <begin_vertex>
vRailWorld=(modelMatrix*vec4(position,1.)).xyz; ${e?`vPlatform=position; vGrainLayer=surf.x;`:``}`),n.fragmentShader=n.fragmentShader.replace(`#include <common>`,`#include <common>
varying vec3 vRailWorld; ${o} uniform sampler2D uNoise; uniform float uWetness, uRain;
    uniform sampler2D uTRCol, uTRRelief, uTRMasks; uniform vec2 uTRRepeat; uniform float uTROn;
    ${J}`).replace(`#include <color_fragment>`,`#include <color_fragment>
      vec2 xy=vRailWorld.xz+vRailWorld.y*vec2(.34,.72);
      vec4 grain=texture2D(uNoise,xy*1.6);
      vec2 faceUV; vec4 mineral; vec3 tone;
      ${s}
       float streak=texture2D(uNoise,vRailWorld.xz*.49+vRailWorld.y*vec2(.07,.035)).a;
       float wash=texture2D(uNoise,xy*.065).r;
       float exposed=${e?`mix(.16,1.,max(smoothstep(29.,31.3,abs(vPlatform.z)),smoothstep(4.62,4.92,vPlatform.y)))`:t?`.12`:`1.`};
       float wet=exposed*uWetness*smoothstep(.28,.65,wash+.24*streak);
      vec2 tuv=xy*uTRRepeat;
      vec4 trel=texture2D(uTRRelief,tuv);
      vec4 tmsk=texture2D(uTRMasks,tuv);
      float transitWet=clamp(wet*(.3+.7*tmsk.g)+wet*.35*tmsk.b,0.,1.);
      diffuseColor.rgb *= (.77+.41*wash+.20*(grain.a-.5)) * (1.-.22*smoothstep(.53,.79,streak));
      diffuseColor.rgb *= mix(vec3(1.),tone,strength) * (1.-wet*(.12+.20*wash));
      if(uTROn>.5){
        vec3 talb=texture2D(uTRCol,tuv).rgb;
        diffuseColor.rgb *= mix(vec3(1.),talb*2.4,.5) * (1.-.3*transitWet);
      }`).replace(`#include <roughnessmap_fragment>`,`#include <roughnessmap_fragment>
roughnessFactor=mix(.66+.24*mineral.w,.32+.33*wash,wet);
roughnessFactor=mix(roughnessFactor,mix(trel.a,.22,transitWet),uTROn*.7);`).replace(`#include <normal_fragment_maps>`,`#include <normal_fragment_maps>
normal=surfBend(normal,-vViewPosition,faceUV,mineral.xy*relief*(1.-.72*wet)${t?``:`+.012*exposed*uRain*(grain.rg-.5)`});
normal=surfBend(normal,-vViewPosition,tuv,(trel.rg-.5)*(1.5*uTROn));`)})}Q(!1),Q(!0),Q(!1,!0),Q(!1,!1,!0),Q(!1,!0,!0),X(new b.MeshStandardMaterial({vertexColors:!0,metalness:.47,roughness:.48}),`metro-fixtures`,e=>{Object.assign(e.uniforms,q),e.vertexShader=e.vertexShader.replace(`#include <common>`,`#include <common>
attribute vec4 surf; varying vec4 vSurf; varying vec3 vFixWorld;`).replace(`#include <begin_vertex>`,`#include <begin_vertex>
vSurf = surf; vFixWorld = position;`),e.fragmentShader=e.fragmentShader.replace(`#include <common>`,`#include <common>
${J}
varying vec4 vSurf; varying vec3 vFixWorld;`).replace(`#include <color_fragment>`,`#include <color_fragment>
      vec2 fixP = vFixWorld.xz + vFixWorld.y * vec2(.34, .72);
      int fixLayer = int(floor(vSurf.x + .5));
      if (fixLayer < 0) fixLayer = ${K(`metal-painted`)};
      vec3 fixTone = surfTone(fixP, fixLayer); vec4 fixBump = surfBump(fixP, fixLayer);
      diffuseColor.rgb *= mix(vec3(1.), fixTone, .72);`).replace(`#include <roughnessmap_fragment>`,`#include <roughnessmap_fragment>
roughnessFactor = clamp(roughnessFactor + fixBump.w * .16, .08, 1.);`).replace(`#include <normal_fragment_maps>`,`#include <normal_fragment_maps>
normal = surfBend(normal, -vViewPosition, fixP, fixBump.xy * .34);`)}),new b.MeshBasicMaterial({color:3158323,side:b.DoubleSide,depthTest:!1,depthWrite:!1,stencilWrite:!0,stencilRef:3,stencilFunc:b.AlwaysStencilFunc,stencilZPass:b.ReplaceStencilOp});const lr=[`cap`,`beanie`,`kufi`,`songkok`,`turban`,`sunhat`,`nonla`,`ghutra`,`agal`,`glasses`,`shades`,`phones`,`pack`,`tote`,`paper`,`brief`,`sling`,`cup`,`studs`],ur=[`cap`,`beanie`,`kufi`,`songkok`,`turban`,`sunhat`,`nonla`,`ghutra`],$=(e,t,n)=>Math.min(n,Math.max(t,e));function dr(e,t){let n=lr.indexOf(e),[r,i,a,o]=t.face,s=t.head,c=t.torso,l=t.joints,u=(e,t,r,i,a,o,s,c=!1)=>({kind:n,bone:(e=>O.indexOf(e))(e),m:Float64Array.of(t,0,0,a,0,r,0,o,0,0,i,s),hang:c});if(e===`phones`){let e=t.ear?.[0]??o-.022,n=(i-e+.003)/1.69;return u(`head`,$((t.ear?.[4]??V(s,o,1)+.008)-.005,.068,.093),n,.105,0,e+.42*n,(t.ear?.[1]??0)-.005)}if(ur.includes(e)||e===`agal`){let e=a+.022,t=V(s,e,2),n=V(s,e,5);return u(`head`,V(s,e,1)+.002,i-e,(n-t)/2+.003,0,e,(t+n)/2)}switch(e){case`glasses`:case`shades`:{let e=V(s,o-.004,3)-.007,n=$(Math.max(r/.0325,((t.ear?.[4]??.085)-.007)/.078),.94,1.11),i=$((t.ear?.[1]??e+.119)-e,.093,.153);return u(`head`,n,r/.0325,i/.119,0,o+.001,e)}case`studs`:{let e=t.ear??[o-.01,0,.03,.02,.09],n=e[0]-e[2]*.84;return u(`head`,V(s,n,1)+.009,1,1,0,n,e[1]-.008)}case`pack`:{let e=l.pit[1]-.035;return u(`chest`,.95,.95,.95,0,e,Math.max(V(c,e,4),V(c,e+.15,4))+.082)}case`sling`:{let e=l.hipR[1]-.02;return u(`pelvis`,1,1,1,V(c,e,2)+.035,e,.03)}case`cup`:return u(`gripR`,1,1,1,.004,-.047,-.078);default:return u(`gripL`,1,1,1,0,-.03,-.085,!0)}}new b.Matrix4,new b.Color(1,1,1);export{O as BONES,ur as HATS,lr as PROPS,at as Rig,dr as fit};