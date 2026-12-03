// Babita Food Cart shared image compressor
// Targets 20–50 KB. Size is content-dependent; it shrinks resolution/quality until <=50 KB.
(function(root){
  function readUrl(blob){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(blob)})}
  async function compress(file, options){
    if(!file||!file.type.startsWith('image/'))throw new Error('Please select an image file');
    if(file.size>30*1024*1024)throw new Error('Image must be smaller than 30 MB');
    const cfg=Object.assign({maxWidth:800,maxHeight:800,maxKB:50,minWidth:240},options||{});
    const source=await createImageBitmap(file).catch(()=>null);
    let width,height;
    if(source){width=source.width;height=source.height}else{
      const url=URL.createObjectURL(file);try{const img=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=url});width=img.naturalWidth;height=img.naturalHeight}finally{URL.revokeObjectURL(url)}}
    let scale=Math.min(1,cfg.maxWidth/width,cfg.maxHeight/height);let blob=null;
    for(let pass=0;pass<6&&(!blob||blob.size>cfg.maxKB*1024);pass++){
      const canvas=document.createElement('canvas');canvas.width=Math.max(cfg.minWidth,Math.round(width*scale));canvas.height=Math.max(cfg.minWidth,Math.round(height*scale));
      const ctx=canvas.getContext('2d',{alpha:false});ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);if(source)ctx.drawImage(source,0,0,canvas.width,canvas.height);else{const url=URL.createObjectURL(file);try{const img=await new Promise((resolve,reject)=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=reject;i.src=url});ctx.drawImage(img,0,0,canvas.width,canvas.height)}finally{URL.revokeObjectURL(url)}}
      const quality=[0.72,0.62,0.52,0.42,0.32,0.24][pass];blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',quality));if(blob&&blob.size>cfg.maxKB*1024){scale*=0.78}
    }
    if(source&&source.close)source.close();if(!blob)throw new Error('Could not compress image');if(blob.size>50*1024)throw new Error('Image is still too detailed. Select a smaller or simpler photo.');return{blob,dataUrl:await readUrl(blob),width:Math.round(width*scale),height:Math.round(height*scale),bytes:blob.size};
  }
  root.BabitaImage={compress};
})(window);
