// Mikrofon ned til 16 kHz, 100 ms om gangen.
registerProcessor('mik',class extends AudioWorkletProcessor{constructor(){super();this.f=sampleRate/16000;this.p=0;this.s=0;this.n=0;this.u=new Int16Array(1600);this.i=0}
  process(I){const c=I[0]&&I[0][0];if(c)for(const v of c){this.s+=v;this.n++;this.p++;if(this.p>=this.f){this.p-=this.f;const m=Math.max(-1,Math.min(1,this.s/this.n));this.u[this.i++]=m*32767;this.s=this.n=0;if(this.i===1600){const b=this.u;this.port.postMessage(b,[b.buffer]);this.u=new Int16Array(1600);this.i=0}}}return true}});
