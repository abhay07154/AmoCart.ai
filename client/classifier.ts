interface Tensor {
  resizeBilinear(size:number[],align:boolean):Tensor
  toFloat():Tensor
  div(n:number):Tensor
  sub(n:number):Tensor
  expandDims():Tensor
  dataSync():Float32Array
}
interface Model { predict(x:Tensor):Tensor }
declare const tf:{
  ready():Promise<void>
  setBackend(name:string):Promise<boolean>
  browser:{fromPixels(canvas:HTMLCanvasElement):Tensor}
  loadLayersModel(path:string):Promise<Model>
  tidy<T>(fn:()=>T):T
}
async function load(){
  await tf.setBackend("cpu")
  await tf.ready()
  const labels:string[]=await (await fetch('/static/model/labels.json')).json()
  const model=await tf.loadLayersModel('/static/model/model.json')
  return {labels,model}
}
let pending:ReturnType<typeof load>|undefined
export async function classify(canvas:HTMLCanvasElement){
  const pixels=canvas.getContext('2d')!.getImageData(0,0,canvas.width,canvas.height).data
  let detail=0
  for(let i=4;i<pixels.length;i+=4) detail+=Math.abs(pixels[i+1]-pixels[i-3])
  if(detail*4/pixels.length<1.2)return []
  const start=performance.now()
  const {model,labels}=await (pending??=load().catch(e=>{pending=undefined;throw e}))
  const values=tf.tidy(()=>Array.from(model.predict(tf.browser.fromPixels(canvas).resizeBilinear([224,224],true).toFloat().div(127.5).sub(1).expandDims()).dataSync()))
  if(values.length!==labels.length)throw Error('Model and labels differ')
  const results=values.map((score,i)=>({name:labels[i].split(',')[0],score})).sort((a,b)=>b.score-a.score).slice(0,3)
  performance.measure('amocart.mobilenet',{start,detail:{costINR:0,score:results[0].score}})
  return results
}
