import {renderRatio} from './graphics.js?v=248';

const turn=2*Math.PI;
let texturePromise,renderer,grayscale;

function loadRelief(){
  // Shaded Relief, Natural Earth 1:50m. The grayscale midpoint represents flat terrain.
  return texturePromise??=(async()=>{
    const image=new Image();
    image.src='./assets/orbital-relief.webp?v=248';
    await image.decode();
    return image;
  })().catch(error=>{texturePromise=null;throw error;});
}

// Share a single texture and drawing context across campaign screen changes.
function createRenderer(image){
  const canvas=document.createElement('canvas');
  const gl=canvas.getContext('webgl',{alpha:true,antialias:false,depth:false,stencil:false});
  if(!gl)return null;
  const program=gl.createProgram();
  function attach(type,source){
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source);gl.compileShader(shader);gl.attachShader(program,shader);gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER,`
    attribute vec2 corner;
    varying vec2 uv;
    void main(){uv=vec2(corner.x,-corner.y)*.5+.5;gl_Position=vec4(corner,0.,1.);}
  `);
  attach(gl.FRAGMENT_SHADER,`
    precision highp float;
    varying vec2 uv;
    uniform vec4 bounds;
    uniform vec3 camera;
    uniform sampler2D relief;
    void main(){
      vec2 en=bounds.xy+uv*bounds.zw;
      float z2=1.-dot(en,en);
      if(z2<=0.){gl_FragColor=vec4(0.);return;}
      float z=sqrt(z2);
      float u=.5+(camera.x+atan(en.x,z*camera.y-en.y*camera.z))/6.283185307;
      float v=.5-asin(clamp(en.y*camera.y+z*camera.z,-1.,1.))/3.141592654;
      float shade=(texture2D(relief,vec2(u,v)).r*255.-128.)/127.;
      vec3 tint=shade>0.?vec3(238.,240.,243.):vec3(4.,6.,9.);
      float alpha=abs(shade)*(shade>0.?96.:132.)*.76/255.*min(1.,z*9.);
      gl_FragColor=vec4(tint/255.*alpha,alpha);
    }
  `);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1, 1,-1, -1,1, 1,1]),gl.STATIC_DRAW);
  const corner=gl.getAttribLocation(program,'corner');
  gl.enableVertexAttribArray(corner);gl.vertexAttribPointer(corner,2,gl.FLOAT,false,0,0);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  const limit=gl.getParameter(gl.MAX_TEXTURE_SIZE);
  let source=image;
  if(image.width>limit){
    source=document.createElement('canvas');source.width=limit;source.height=limit/2;
    source.getContext('2d').drawImage(image,0,0,source.width,source.height);
  }
  gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,gl.LUMINANCE,gl.UNSIGNED_BYTE,source);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.generateMipmap(gl.TEXTURE_2D);
  if(gl.getError()!==gl.NO_ERROR)return null;
  const bounds=gl.getUniformLocation(program,'bounds'),camera=gl.getUniformLocation(program,'camera');
  return (ctx,box,lon,cp,sp)=>{
    if(gl.isContextLost())return false;
    const {width,height}=ctx.canvas;
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    gl.viewport(0,0,width,height);
    gl.uniform4fv(bounds,box);gl.uniform3f(camera,lon,cp,sp);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    ctx.globalCompositeOperation='copy';ctx.drawImage(canvas,0,0);ctx.globalCompositeOperation='source-over';
    return true;
  };
}

function readGrayscale(image){
  const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=128;
  const ctx=canvas.getContext('2d',{willReadFrequently:true}),values=new Uint8Array(image.width*image.height);
  for(let y=0;y<image.height;y+=canvas.height){
    const rows=Math.min(canvas.height,image.height-y);
    ctx.drawImage(image,0,y,image.width,rows,0,0,image.width,rows);
    const {data}=ctx.getImageData(0,0,image.width,rows);
    for(let i=0;i<rows*image.width;i++)values[y*image.width+i]=data[i*4];
  }
  return values;
}

function rasterize(ctx,image,box,lon,cp,sp){
  grayscale??=readGrayscale(image);
  const {width,height}=ctx.canvas,out=ctx.createImageData(width,height),data=out.data;
  const tw=image.width,th=image.height;
  for(let row=0;row<height;row++){
    const north=box[1]+(row+.5)*box[3]/height;
    for(let col=0;col<width;col++){
      const east=box[0]+(col+.5)*box[2]/width,z2=1-north*north-east*east;
      if(z2<=0)continue;
      const z=Math.sqrt(z2),u=.5+(lon+Math.atan2(east,z*cp-north*sp))/turn;
      const tx=(u-Math.floor(u))*tw-.5;
      const ty=Math.max(0,Math.min(th-1,(.5-Math.asin(Math.max(-1,Math.min(1,north*cp+z*sp)))/Math.PI)*th-.5));
      const ix=Math.floor(tx),x0=(ix+tw)%tw,x1=(x0+1)%tw,fx=tx-ix;
      const iy=Math.floor(ty),y0=iy*tw,y1=Math.min(th-1,iy+1)*tw,fy=ty-iy;
      const a=grayscale[y0+x0]*(1-fx)+grayscale[y0+x1]*fx,b=grayscale[y1+x0]*(1-fx)+grayscale[y1+x1]*fx;
      const shade=(a+(b-a)*fy-128)/127,i=4*(row*width+col),color=shade>0?238:4;
      data[i]=color;data[i+1]=color+2;data[i+2]=color+5;
      data[i+3]=Math.abs(shade)*(shade>0?96:132)*.76*Math.min(1,z*9);
    }
  }
  ctx.putImageData(out,0,0);
}

export function mountRelief(layer,redraw,signal){
  const canvas=layer.querySelector('canvas'),ctx=canvas.getContext('2d');
  let requested=false,texture=null,lastKey='';
  return function update({x,y,radius,width,height,center},fast){
    if(!texture){
      if(!requested){
        requested=true;
        loadRelief().then(image=>{if(!signal.aborted){texture=image;redraw();}}).catch(()=>{});
      }
      return;
    }
    if(renderer===undefined)renderer=createRenderer(texture);
    // At close zoom draw just the visible rectangle at the selected display resolution.
    const left=Math.max(0,x-radius),top=Math.max(0,y-radius);
    const w=Math.min(width,x+radius)-left,h=Math.min(height,y+radius)-top;
    const ratio=renderRatio(width,height);
    const scale=fast&&!renderer?Math.min(ratio,Math.sqrt(220000/(w*h))):ratio;
    const cw=Math.max(1,Math.ceil(w*scale)),ch=Math.max(1,Math.ceil(h*scale));
    const key=[left,top,w,h,radius,cw,ch,...center].join(':');
    if(key===lastKey)return;
    lastKey=key;
    layer.setAttribute('x',left);layer.setAttribute('y',top);layer.setAttribute('width',w);layer.setAttribute('height',h);
    if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
    const box=[(left-x)/radius,(y-top)/radius,w/radius,-h/radius];
    const lon=center[0]*Math.PI/180,lat=center[1]*Math.PI/180,cp=Math.cos(lat),sp=Math.sin(lat);
    if(renderer&&renderer(ctx,box,lon,cp,sp))return;
    renderer=null;rasterize(ctx,texture,box,lon,cp,sp);
  };
}
