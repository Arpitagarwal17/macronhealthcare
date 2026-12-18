// Turntable frames rendered locally from the same three models as the WebGL scene.
window.macronTurntable = async function (canvas, compact=false) {
  const ctx=canvas.getContext('2d',{alpha:true});
  const prefix=compact?'quick-turn':'turn';
  const [wide,narrow,...models]=await Promise.all(['plate','plate-narrow',prefix+0,prefix+1,prefix+2].map(async key=>{
    const img=new Image();
    img.src='/care/'+key+'.webp';
    await img.decode();
    return img;
  }));
  let last='';
  function draw(turn,spins){
    const pixelRatio=Math.min(devicePixelRatio||1,2,1760/canvas.clientWidth);
    const width=Math.round(canvas.clientWidth*pixelRatio),height=Math.round(canvas.clientHeight*pixelRatio);
    if(!width || !height)return [];
    const small=width/height<1.6;
    const eye=small?2.20:1.58,fy=small?.30:.275,span=small?5.50:5.52;
    const vertical=span*height/width;
    const packs=models.map((image,i)=>{
      const angle=(i-turn)*Math.PI*2/3;
      const s=Math.sin(angle),c=Math.cos(angle);
      const factor=7.25/(7.25-.908*c+.085);
      const scale=[1.415,.998,1.34][i]*(.865+.135*c);
      const h=scale*factor/vertical;
      const w=h*(height/width)*(i===1?1.5:1);
      const x=.5+1.69*s*factor/span,y=.5+((factor-1)*eye+fy)/vertical;
      const k=(Math.round(spins[i]/10)%36+36)%36;
      return {box:[x-w*.5,y-h-.04,w,h+.1,c],size:h*height*1.91,frame:k,image,x:x*width,y:(y-h*.49)*height,z:c};
    });
    const boxes=packs.map(p=>p.box);
    const signature=[width,height,turn.toFixed(5),...packs.map(p=>p.frame)].join('/');
    if(signature===last)return boxes;
    last=signature;
    if(canvas.width!==width||canvas.height!==height){
      canvas.width=width;canvas.height=height;
      ctx.imageSmoothingEnabled=true;
      ctx.imageSmoothingQuality='high';
    }
    ctx.clearRect(0,0,width,height);
    ctx.drawImage(small?narrow:wide,0,0,width,height);
    for(const p of packs.sort((a,b)=>a.z-b.z)){
      const s=p.image.width/6,k=p.frame;
      ctx.drawImage(p.image,s*(k%6),s*Math.floor(k/6),s,s,p.x-p.size/2,p.y-p.size/2,p.size,p.size);
    }
    return boxes;
  }
  return {draw,frameDegrees:10,dispose(){models.length=0;canvas.width=1;canvas.height=1;}};
};
