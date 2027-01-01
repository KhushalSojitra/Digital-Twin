/**
 * The 360 viewer inside a saved proof: it needs nothing but a browser, also without internet. One window for all pictures; drag to
 * look around, wheel to zoom, Esc to close. Without WebGL the flat 360 picture is shown.
 */
const SCRIPT = String.raw`
(function(){
var box=document.getElementById('rv'),cv=box.querySelector('canvas'),im=box.querySelector('img'),cap=box.querySelector('span'),P,yaw=0,pit=0,fov=85,pic=null;
var gl=cv.getContext('webgl'),u={};
if(gl){
 var sh=function(t,s){var x=gl.createShader(t);gl.shaderSource(x,s);gl.compileShader(x);return x};
 var p=gl.createProgram();
 gl.attachShader(p,sh(gl.VERTEX_SHADER,'attribute vec2 a;varying vec2 q;void main(){q=a;gl_Position=vec4(a,0.,1.);}'));
 gl.attachShader(p,sh(gl.FRAGMENT_SHADER,'precision highp float;varying vec2 q;uniform sampler2D t;uniform float y,v,f,r;void main(){vec3 d=normalize(vec3(q.x*f*r,q.y*f,1.));float c=cos(v),s=sin(v);d=vec3(d.x,d.y*c+d.z*s,d.z*c-d.y*s);float lo=atan(d.x,d.z)+y;gl_FragColor=texture2D(t,vec2(fract(lo/6.2831853),.5-asin(clamp(d.y,-1.,1.))/3.14159265));}'));
 gl.linkProgram(p);gl.useProgram(p);
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
 var a=gl.getAttribLocation(p,'a');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
 ['y','v','f','r'].forEach(function(k){u[k]=gl.getUniformLocation(p,k)});
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
 [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]].forEach(function(x){gl.texParameteri(gl.TEXTURE_2D,x[0],x[1])});
}
function draw(){if(!gl||!pic||box.hidden)return;var w=cv.clientWidth*devicePixelRatio|0,h=cv.clientHeight*devicePixelRatio|0;if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}gl.viewport(0,0,w,h);gl.uniform1f(u.y,yaw*Math.PI/180);gl.uniform1f(u.v,pit*Math.PI/180);gl.uniform1f(u.f,Math.tan(fov*Math.PI/360));gl.uniform1f(u.r,w/h);gl.drawArrays(gl.TRIANGLE_STRIP,0,4)}
function show(e){P=P||JSON.parse(document.getElementById('rounds').textContent);yaw=+e.dataset.y;pit=+e.dataset.v;fov=75;cap.textContent=e.dataset.t;box.hidden=false;cv.hidden=!gl;im.hidden=!!gl;
 if(!gl){im.src=P[+e.dataset.p];return}
 pic=null;var i=new Image();i.onload=function(){pic=i;gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,i);draw()};i.src=P[+e.dataset.p]}
document.querySelectorAll('img.r').forEach(function(e){e.onclick=function(){show(e)};e.onkeydown=function(k){if(k.key==='Enter')show(e)}});
box.querySelector('button').onclick=function(){box.hidden=true};
addEventListener('keydown',function(k){if(k.key==='Escape')box.hidden=true});
var at=null;cv.onpointerdown=function(e){at=[e.clientX,e.clientY];cv.setPointerCapture(e.pointerId)};
cv.onpointermove=function(e){if(!at)return;var k=fov/cv.clientHeight;yaw-=(e.clientX-at[0])*k;pit=Math.max(-85,Math.min(85,pit+(e.clientY-at[1])*k));at=[e.clientX,e.clientY];draw()};
cv.onpointerup=function(){at=null};
cv.onwheel=function(e){e.preventDefault();fov=Math.max(30,Math.min(100,fov+(e.deltaY>0?5:-5)));draw()};
addEventListener('resize',draw);
})()`

export const ROUND_VIEWER = `<style>img.r{cursor:pointer;outline-offset:2px}img.r:hover{outline:3px solid #546e7a}#rv{position:fixed;inset:0;background:#0b0f11;z-index:9}#rv[hidden]{display:none}#rv canvas{width:100%;height:100%;cursor:grab;touch-action:none}#rv canvas[hidden],#rv img[hidden]{display:none}#rv img{width:100%;height:100%;object-fit:contain;border-radius:0}#rv span,#rv button{position:absolute;top:16px;background:rgba(20,26,29,.75);color:#fff;border:0;border-radius:9px;padding:8px 14px;font:14px system-ui,sans-serif}#rv span{left:16px}#rv button{right:16px;cursor:pointer}@media print{#rv{display:none}}</style>
<div id="rv" hidden><canvas></canvas><img alt="" hidden><span></span><button>Close</button></div>`
/** Goes last in the file, after the pictures. */
export const ROUND_SCRIPT = `<script>${SCRIPT}</script>`
